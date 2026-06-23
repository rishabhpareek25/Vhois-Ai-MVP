from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.auth.cognito import AuthUser
from app.auth.deps import get_current_user
from app.services.feature_access_service import (
    FEATURE_KEYS,
    FeatureKey,
    get_feature_access,
    set_feature_enabled,
    unlock_feature,
)

router = APIRouter(prefix="/me/features", tags=["features"])


class FeatureToggleRequest(BaseModel):
    feature: FeatureKey
    enabled: bool


class FeatureUnlockRequest(BaseModel):
    feature: FeatureKey
    code: str = Field(min_length=1, max_length=64)


@router.get("")
def read_features(user: AuthUser = Depends(get_current_user)):
    return get_feature_access(user.user_id)


@router.post("/unlock")
def unlock(body: FeatureUnlockRequest, user: AuthUser = Depends(get_current_user)):
    if body.feature not in FEATURE_KEYS:
        raise HTTPException(status_code=400, detail="Unknown feature")
    try:
        return unlock_feature(user.user_id, body.feature, body.code)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.patch("")
def update_features(body: FeatureToggleRequest, user: AuthUser = Depends(get_current_user)):
    if body.feature not in FEATURE_KEYS:
        raise HTTPException(status_code=400, detail="Unknown feature")
    try:
        return set_feature_enabled(user.user_id, body.feature, body.enabled)
    except ValueError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
