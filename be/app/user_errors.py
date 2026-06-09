"""Map internal failures to safe client-facing messages."""

import re


def ai_generation_error(exc: Exception) -> str:
    msg = str(exc).lower()
    if any(k in msg for k in ("401", "403", "expired", "unauthorized", "invalid token", "security token")):
        return "AI is temporarily unavailable. Please try again shortly."
    if "invalid json" in msg or "empty response" in msg:
        return "AI could not build a response. Try a shorter or simpler prompt."
    if "timeout" in msg or "unreachable" in msg:
        return "AI request timed out. Please try again."
    if "transcription api" in msg:
        return "Transcription service is unavailable. Please try again later."
    return "Something went wrong. Please try again."


def sanitize_client_detail(detail: str) -> str:
    if not detail:
        return "Something went wrong. Please try again."
    low = detail.lower()
    if any(k in low for k in ("bedrock", "mantle", "boto", "dynamodb", ".env", "api_key", "aws ", "iam")):
        return ai_generation_error(Exception(detail))
    detail = re.sub(r"\s+", " ", detail).strip()
    if len(detail) > 160:
        return detail[:157] + "..."
    return detail
