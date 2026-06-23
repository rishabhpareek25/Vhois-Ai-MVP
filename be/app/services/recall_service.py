import httpx
import logging
from typing import Any
from app.config import get_settings

logger = logging.getLogger(__name__)

settings = get_settings()

RECALL_BASE_URL = "https://us-west-2.recall.ai/api/v1"

def create_bot(
    meeting_url: str,
    user_id: str,
    job_id: str,
    *,
    language: str = "en",
    speaker_mode: str = "auto",
    num_speakers: int | None = None,
    min_speakers: int | None = None,
    max_speakers: int | None = None,
) -> dict[str, Any]:
    if not settings.recall_api_key:
        raise ValueError("RECALL_API_KEY is not configured")
        
    headers = {
        "Authorization": f"Token {settings.recall_api_key}",
        "Content-Type": "application/json"
    }

    metadata: dict[str, str] = {
        "user_id": str(user_id),
        "job_id": str(job_id),
        "language": str(language),
        "speaker_mode": str(speaker_mode),
    }
    if num_speakers is not None:
        metadata["num_speakers"] = str(num_speakers)
    if min_speakers is not None:
        metadata["min_speakers"] = str(min_speakers)
    if max_speakers is not None:
        metadata["max_speakers"] = str(max_speakers)
    
    # We pass user_id and job_id in the metadata so the webhook knows who owns the job
    payload = {
        "meeting_url": meeting_url,
        "bot_name": '"Vhois Memory" is now active',
        "metadata": metadata,
        "output_media": {
            "camera": {
                "kind": "webpage",
                "config": {
                    "url": "https://dashboard.vhoisai.in/api/bot/avatar"
                }
            }
        }
    }
    
    # Send request to Recall.ai
    response = httpx.post(f"{RECALL_BASE_URL}/bot", json=payload, headers=headers, timeout=15.0)
    
    if response.status_code >= 400:
        logger.error(f"Failed to create Recall bot: {response.text}")
        raise Exception(f"Recall API Error: {response.text}")
        
    return response.json()

def get_bot(bot_id: str) -> dict[str, Any]:
    if not settings.recall_api_key:
        raise ValueError("RECALL_API_KEY is not configured")
        
    headers = {
        "Authorization": f"Token {settings.recall_api_key}",
    }
    
    response = httpx.get(f"{RECALL_BASE_URL}/bot/{bot_id}", headers=headers, timeout=15.0)
    
    if response.status_code >= 400:
        logger.error(f"Failed to fetch Recall bot {bot_id}: {response.text}")
        response.raise_for_status()
        
    return response.json()


def participants_download_url(bot_details: dict[str, Any]) -> str | None:
    recordings = bot_details.get("recordings") or []
    for rec in recordings:
        if not isinstance(rec, dict):
            continue
        media = rec.get("media_shortcuts") or {}
        participant_events = media.get("participant_events") or {}
        data = participant_events.get("data") or {}
        url = data.get("participants_download_url")
        if url:
            return url
    return None


async def fetch_participant_count(bot_details: dict[str, Any]) -> int | None:
    url = participants_download_url(bot_details)
    if not url:
        return None
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            participants = response.json()
            if isinstance(participants, list) and participants:
                return len(participants)
    except Exception as exc:
        logger.warning("Failed to fetch Recall participant roster: %s", exc)
    return None
