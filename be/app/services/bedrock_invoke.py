"""Low-level Bedrock invoke helpers (Converse + InvokeModel)."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Any

from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class BedrockInvokeError:
    model_id: str
    code: str
    message: str

    @property
    def is_account_blocked(self) -> bool:
        return self.code == "ValidationException" and "not allowed" in self.message.lower()

    @property
    def is_iam_denied(self) -> bool:
        return self.code == "AccessDeniedException"

    @property
    def is_invalid_model(self) -> bool:
        return self.code == "ValidationException" and "invalid" in self.message.lower()


def extract_text_from_invoke_body(response_body: dict[str, Any]) -> str:
    output = response_body.get("output", {})
    message = output.get("message", {})
    content = message.get("content", [])
    if content and isinstance(content, list):
        for block in content:
            if isinstance(block, dict) and "text" in block:
                return block["text"]
    if "completion" in response_body:
        return str(response_body["completion"])
    if "results" in response_body:
        results = response_body["results"]
        if results and isinstance(results, list):
            output_text = results[0].get("outputText")
            if output_text:
                return output_text
    generations = response_body.get("generations")
    if generations and isinstance(generations, list):
        text = generations[0].get("text")
        if text:
            return text
    raise ValueError("Unable to extract text from Bedrock response")


def extract_text_from_converse(response: dict[str, Any]) -> str:
    content = response.get("output", {}).get("message", {}).get("content", [])
    for block in content:
        if isinstance(block, dict) and "text" in block:
            return block["text"]
    raise ValueError("Unable to extract text from Bedrock Converse response")


def _build_invoke_model_body(model_id: str, prompt: str, max_tokens: int, temperature: float) -> dict[str, Any]:
    mid = model_id.lower()
    if "anthropic.claude" in mid:
        return {
            "anthropic_version": "bedrock-2023-05-31",
            "max_tokens": max_tokens,
            "temperature": temperature,
            "messages": [{"role": "user", "content": prompt}],
        }
    if "meta.llama" in mid:
        return {
            "prompt": prompt,
            "max_gen_len": max_tokens,
            "temperature": temperature,
        }
    if "mistral" in mid:
        return {
            "prompt": f"<s>[INST] {prompt} [/INST]",
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
    if "cohere" in mid:
        return {
            "message": prompt,
            "max_tokens": max_tokens,
            "temperature": temperature,
        }
    if "amazon.titan" in mid:
        return {
            "inputText": prompt,
            "textGenerationConfig": {
                "maxTokenCount": max_tokens,
                "temperature": temperature,
            },
        }
    # Nova and most Amazon models
    return {
        "messages": [{"role": "user", "content": [{"text": prompt}]}],
        "inferenceConfig": {
            "max_new_tokens": max_tokens,
            "temperature": temperature,
        },
    }


def invoke_text(
    client: Any,
    model_id: str,
    prompt: str,
    *,
    max_tokens: int = 2000,
    temperature: float = 0.2,
    prefer_converse: bool = True,
) -> str:
    """Return model text output; raises ClientError on failure."""
    if prefer_converse and _supports_converse(model_id):
        try:
            response = client.converse(
                modelId=model_id,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={
                    "maxTokens": max_tokens,
                    "temperature": temperature,
                },
            )
            return extract_text_from_converse(response)
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code not in ("ValidationException", "AccessDeniedException"):
                raise
            logger.debug(
                "Converse failed for %s (%s), trying InvokeModel",
                model_id,
                code,
            )

    body = _build_invoke_model_body(model_id, prompt, max_tokens, temperature)
    response = client.invoke_model(
        modelId=model_id,
        body=json.dumps(body),
        contentType="application/json",
        accept="application/json",
    )
    raw_body = response["body"].read().decode("utf-8")
    return extract_text_from_invoke_body(json.loads(raw_body))


def invoke_stream(
    client: Any,
    model_id: str,
    prompt: str,
    *,
    max_tokens: int = 200,
    temperature: float = 0.2,
    prefer_converse: bool = True,
) -> Any:
    """Yields text chunks from Bedrock stream; falls back to single invoke if stream not supported."""
    if prefer_converse and _supports_converse(model_id):
        try:
            response = client.converse_stream(
                modelId=model_id,
                messages=[{"role": "user", "content": [{"text": prompt}]}],
                inferenceConfig={
                    "maxTokens": max_tokens,
                    "temperature": temperature,
                },
            )
            for chunk in response.get("stream", []):
                if "contentBlockDelta" in chunk:
                    delta = chunk["contentBlockDelta"].get("delta", {})
                    if "text" in delta:
                        yield delta["text"]
            return
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code not in ("ValidationException", "AccessDeniedException"):
                raise
            logger.debug("Converse stream failed for %s (%s), falling back to invoke_text", model_id, code)

    # Fallback if streaming is not supported by the model/region
    text = invoke_text(client, model_id, prompt, max_tokens=max_tokens, temperature=temperature, prefer_converse=prefer_converse)
    yield text


def _supports_converse(model_id: str) -> bool:
    mid = model_id.lower()
    if mid.startswith(("apac.", "us.", "eu.", "global.")):
        return True
    blocked = ("cohere.", "amazon.titan", "ai21.")
    return not any(mid.startswith(p) for p in blocked)


def probe_model(
    client: Any,
    model_id: str,
    *,
    prefer_converse: bool = True,
) -> tuple[bool, BedrockInvokeError | None]:
    try:
        invoke_text(
            client,
            model_id,
            "Reply with exactly: OK",
            max_tokens=16,
            temperature=0.0,
            prefer_converse=prefer_converse,
        )
        return True, None
    except ClientError as exc:
        err = exc.response.get("Error", {})
        return False, BedrockInvokeError(
            model_id=model_id,
            code=err.get("Code", "ClientError"),
            message=err.get("Message", str(exc)),
        )
