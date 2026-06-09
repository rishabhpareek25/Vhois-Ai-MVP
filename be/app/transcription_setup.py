"""Warn if TRANSCRIPTION_API_URL points at this demo API instead of the transcription service."""

import logging

import httpx

from app.config import get_settings

logger = logging.getLogger(__name__)


def validate_transcription_api_url() -> None:
    settings = get_settings()
    if not settings.transcription_api_url:
        return

    url = f"{settings.transcription_api_url}/api/health"
    headers: dict[str, str] = {}
    if "ngrok" in settings.transcription_api_url:
        headers["ngrok-skip-browser-warning"] = "true"

    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(url, headers=headers)
            if response.status_code != 200:
                return
            data = response.json()
            if data.get("service") == "vhois-demo-backend":
                logger.error(
                    "TRANSCRIPTION_API_URL=%s looks like THIS demo backend, "
                    "not the transcription service. Use the URL that exposes "
                    "POST /v1/pipeline/jobs.",
                    settings.transcription_api_url,
                )
    except Exception:
        pass
