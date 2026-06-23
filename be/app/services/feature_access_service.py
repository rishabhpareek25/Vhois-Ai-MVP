import json
from typing import Any, Literal

from botocore.exceptions import ClientError

from app.config import get_settings
from app.services.s3_service import s3_service

FeatureKey = Literal["live_stream", "google_meet"]
FEATURE_KEYS: tuple[FeatureKey, ...] = ("live_stream", "google_meet")

settings = get_settings()


def _prefs_key(user_id: str) -> str:
    return f"users/{user_id}/feature-access.json"


def _code_for(feature: FeatureKey) -> str:
    if feature == "live_stream":
        return settings.feature_code_live_stream
    return settings.feature_code_google_meet


def _load_raw(user_id: str) -> dict[str, Any]:
    if not s3_service.bucket:
        return {}
    try:
        return s3_service.get_json(_prefs_key(user_id))
    except FileNotFoundError:
        return {}
    except ClientError:
        return {}


def _save_raw(user_id: str, data: dict[str, Any]) -> None:
    if not s3_service.bucket:
        raise RuntimeError("S3 bucket is not configured")
    s3_service.put_json(_prefs_key(user_id), data)


def _feature_state(prefs: dict[str, Any], feature: FeatureKey) -> dict[str, bool]:
    server_v = settings.feature_unlock_version
    stale = prefs.get("unlockVersion") != server_v
    unlocked_key = "liveStreamUnlocked" if feature == "live_stream" else "googleMeetUnlocked"
    enabled_key = "liveStreamEnabled" if feature == "live_stream" else "googleMeetEnabled"
    unlocked = (not stale) and bool(prefs.get(unlocked_key))
    enabled = unlocked and bool(prefs.get(enabled_key, True))
    return {"locked": stale or not unlocked, "unlocked": unlocked, "enabled": enabled}


def get_feature_access(user_id: str) -> dict[str, Any]:
    prefs = _load_raw(user_id)
    return {
        "unlockVersion": settings.feature_unlock_version,
        "liveStream": _feature_state(prefs, "live_stream"),
        "googleMeet": _feature_state(prefs, "google_meet"),
    }


def unlock_feature(user_id: str, feature: FeatureKey, code: str) -> dict[str, Any]:
    expected = _code_for(feature)
    if not expected:
        raise ValueError("Feature unlock is not configured on the server")
    if code.strip() != expected:
        raise ValueError("Invalid access code")

    prefs = _load_raw(user_id)
    prefs["unlockVersion"] = settings.feature_unlock_version
    if feature == "live_stream":
        prefs["liveStreamUnlocked"] = True
        prefs["liveStreamEnabled"] = True
    else:
        prefs["googleMeetUnlocked"] = True
        prefs["googleMeetEnabled"] = True
    _save_raw(user_id, prefs)
    return get_feature_access(user_id)


def set_feature_enabled(user_id: str, feature: FeatureKey, enabled: bool) -> dict[str, Any]:
    prefs = _load_raw(user_id)
    if prefs.get("unlockVersion") != settings.feature_unlock_version:
        raise ValueError("Access expired — enter a new unlock code")
    unlocked_key = "liveStreamUnlocked" if feature == "live_stream" else "googleMeetUnlocked"
    enabled_key = "liveStreamEnabled" if feature == "live_stream" else "googleMeetEnabled"
    if not prefs.get(unlocked_key):
        raise ValueError("Feature is locked")
    prefs[enabled_key] = enabled
    _save_raw(user_id, prefs)
    return get_feature_access(user_id)


def require_feature(user_id: str, feature: FeatureKey) -> None:
    state = _feature_state(_load_raw(user_id), feature)
    if not state["enabled"]:
        raise PermissionError("This feature is not enabled for your account")
