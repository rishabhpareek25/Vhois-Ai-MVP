import logging
from typing import Any

import httpx

from app.config import get_settings

settings = get_settings()
logger = logging.getLogger(__name__)


def _api_headers() -> dict[str, str]:
    headers = {
        "Authorization": f"Bearer {settings.transcription_api_key}",
        "Content-Type": "application/json",
    }
    if "ngrok" in settings.transcription_api_url:
        headers["ngrok-skip-browser-warning"] = "true"
    return headers


def _format_api_error(exc: Exception, method: str, url: str) -> str:
    if isinstance(exc, httpx.HTTPStatusError):
        body = exc.response.text[:300] if exc.response.text else ""
        return (
            f"Transcription API {method} {url} returned HTTP {exc.response.status_code}. "
            f"Response: {body or '(empty)'}"
        )
    if isinstance(exc, httpx.RequestError):
        return f"Transcription API {method} {url} unreachable: {exc}"
    return f"Transcription API {method} {url} failed: {exc}"


class TranscriptionClient:
    def __init__(self) -> None:
        self.base_url = settings.transcription_api_url
        self.api_key = settings.transcription_api_key

    async def start_job(self, payload: dict[str, Any]) -> dict[str, Any]:
        url = f"{self.base_url}/v1/pipeline/jobs"
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(url, json=payload, headers=_api_headers())
                response.raise_for_status()
                return response.json()
        except Exception as exc:
            msg = _format_api_error(exc, "POST", url)
            logger.error(msg)
            raise RuntimeError(msg) from exc

    async def poll_job(self, transcription_job_id: str) -> dict[str, Any]:
        url = f"{self.base_url}/v1/pipeline/jobs/{transcription_job_id}"
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.get(url, headers=_api_headers())
                response.raise_for_status()
                return response.json()
        except Exception as exc:
            msg = _format_api_error(exc, "GET", url)
            logger.error(msg)
            raise RuntimeError(msg) from exc


transcription_client = TranscriptionClient()
