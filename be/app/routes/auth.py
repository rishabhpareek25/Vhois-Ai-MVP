import httpx
from fastapi import APIRouter, Depends, HTTPException

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.config import get_settings
from pydantic import BaseModel

router = APIRouter(prefix="/auth", tags=["auth"])


class AuthConfigResponse(BaseModel):
    enabled: bool
    region: str
    userPoolId: str
    clientId: str
    domain: str
    redirectUri: str
    logoutUri: str
    scopes: str
    liveStreamApiKey: str | None = None
    liveStreamUrl: str | None = None


class MeResponse(BaseModel):
    userId: str
    email: str


class TokenRequest(BaseModel):
    code: str
    codeVerifier: str


class TokenResponse(BaseModel):
    access_token: str
    id_token: str
    refresh_token: str | None = None


class RefreshRequest(BaseModel):
    refreshToken: str


class RefreshResponse(BaseModel):
    access_token: str
    id_token: str


@router.get("/config", response_model=AuthConfigResponse)
def auth_config() -> AuthConfigResponse:
    s = get_settings()
    return AuthConfigResponse(
        enabled=s.auth_enabled,
        region=s.cognito_region,
        userPoolId=s.cognito_user_pool_id,
        clientId=s.cognito_client_id,
        domain=s.cognito_domain,
        redirectUri=s.cognito_redirect_uri,
        logoutUri=s.cognito_logout_uri,
        scopes=s.cognito_scopes,
        liveStreamApiKey=s.transcription_api_key,
        liveStreamUrl=s.transcription_api_url,
    )


@router.post("/token", response_model=TokenResponse)
async def exchange_token(body: TokenRequest) -> TokenResponse:
    s = get_settings()
    data = {
        "grant_type": "authorization_code",
        "client_id": s.cognito_client_id,
        "code": body.code,
        "redirect_uri": s.cognito_redirect_uri,
        "code_verifier": body.codeVerifier,
    }
    if s.cognito_client_secret:
        data["client_secret"] = s.cognito_client_secret
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"https://{s.cognito_domain}/oauth2/token",
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail=r.text)
    payload = r.json()
    return TokenResponse(
        access_token=payload["access_token"],
        id_token=payload["id_token"],
        refresh_token=payload.get("refresh_token"),
    )


@router.post("/refresh", response_model=RefreshResponse)
async def refresh_token(body: RefreshRequest) -> RefreshResponse:
    """Exchange a Cognito refresh token for a fresh access + id token pair.

    Cognito does NOT return a new refresh token on refresh — the existing one
    remains valid until it expires (default: 30 days).
    """
    s = get_settings()
    data: dict = {
        "grant_type": "refresh_token",
        "client_id": s.cognito_client_id,
        "refresh_token": body.refreshToken,
    }
    if s.cognito_client_secret:
        data["client_secret"] = s.cognito_client_secret
    async with httpx.AsyncClient() as client:
        r = await client.post(
            f"https://{s.cognito_domain}/oauth2/token",
            data=data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail=r.text)
    payload = r.json()
    return RefreshResponse(
        access_token=payload["access_token"],
        id_token=payload["id_token"],
    )


@router.get("/me", response_model=MeResponse)
def me(user: AuthUser = Depends(get_current_user)) -> MeResponse:
    return MeResponse(userId=user.user_id, email=user.email)
