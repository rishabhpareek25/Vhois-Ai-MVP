"""Amazon Bedrock Mantle — OpenAI-compatible Chat Completions."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class MantleError:
    model_id: str
    status_code: int
    message: str


class MantleHTTPError(Exception):
    def __init__(self, model_id: str, status_code: int, message: str) -> None:
        self.model_id = model_id
        self.status_code = status_code
        self.message = message
        super().__init__(message)


def mantle_base_url() -> str:
    s = get_settings()
    if s.bedrock_mantle_base_url:
        return s.bedrock_mantle_base_url.rstrip("/")
    return f"https://bedrock-mantle.{s.bedrock_region}.api.aws/v1"


def _auth_headers() -> dict[str, str]:
    return {
        "Authorization": f"Bearer {get_settings().bedrock_mantle_api_key}",
        "Content-Type": "application/json",
    }


def _parse_error(model_id: str, response: httpx.Response) -> MantleHTTPError:
    detail = response.text[:500]
    try:
        body = response.json()
        err = body.get("error")
        if isinstance(err, dict):
            detail = str(err.get("message") or err.get("code") or detail)
        elif isinstance(err, str):
            detail = err
    except Exception:
        pass
    return MantleHTTPError(model_id, response.status_code, detail)


def list_models() -> list[str]:
    url = f"{mantle_base_url()}/models"
    with httpx.Client(timeout=30.0) as client:
        response = client.get(url, headers=_auth_headers())
    if response.status_code != 200:
        raise _parse_error("(list)", response)
    data: dict[str, Any] = response.json()
    return [str(m["id"]) for m in data.get("data", []) if m.get("id")]


def chat_completion(
    model_id: str,
    prompt: str,
    *,
    max_tokens: int = 2000,
    temperature: float = 0.2,
    system: str | None = None,
) -> str:
    messages: list[dict[str, str]] = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": model_id,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    url = f"{mantle_base_url()}/chat/completions"
    with httpx.Client(timeout=180.0) as client:
        response = client.post(url, headers=_auth_headers(), json=payload)
    if response.status_code != 200:
        raise _parse_error(model_id, response)

    data: dict[str, Any] = response.json()
    choices = data.get("choices") or []
    if not choices:
        raise ValueError("Mantle returned no choices")
    content = choices[0].get("message", {}).get("content")
    if not content:
        content = choices[0].get("message", {}).get("reasoning")
    if not content:
        raise ValueError("Mantle returned empty content")
    return str(content).strip()


def chat_stream(
    model_id: str,
    prompt: str,
    *,
    max_tokens: int = 2000,
    temperature: float = 0.2,
    system: str | None = None,
) -> Any:
    import json
    messages: list[dict[str, str]] = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": model_id,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "stream": True,
    }
    url = f"{mantle_base_url()}/chat/completions"
    
    with httpx.Client(timeout=60.0) as client:
        with client.stream("POST", url, headers=_auth_headers(), json=payload) as response:
            if response.status_code != 200:
                raise _parse_error(model_id, response)
            for line in response.iter_lines():
                if not line:
                    continue
                if line.startswith("data: "):
                    data_str = line[6:]
                    if data_str.strip() == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data_str)
                        choices = chunk.get("choices", [])
                        if choices:
                            delta = choices[0].get("delta", {})
                            if "content" in delta:
                                yield delta["content"]
                    except Exception:
                        pass


def probe_model(model_id: str) -> tuple[bool, MantleError | None]:
    try:
        chat_completion(
            model_id,
            "Reply with exactly: OK",
            max_tokens=64,
            temperature=0.0,
        )
        return True, None
    except MantleHTTPError as exc:
        return False, MantleError(exc.model_id, exc.status_code, exc.message)
    except Exception as exc:
        return False, MantleError(model_id, 0, str(exc))
