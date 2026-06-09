import logging
from dataclasses import dataclass
from typing import Any

import httpx
from fastapi import HTTPException, status
from jose import JWTError, jwt

from app.config import get_settings

logger = logging.getLogger(__name__)
_jwks_cache: dict[str, Any] | None = None


@dataclass
class AuthUser:
    user_id: str
    email: str = ""


def _issuer() -> str:
    s = get_settings()
    return f"https://cognito-idp.{s.cognito_region}.amazonaws.com/{s.cognito_user_pool_id}"


def _fetch_jwks() -> dict[str, Any]:
    global _jwks_cache
    if _jwks_cache:
        return _jwks_cache
    url = f"{_issuer()}/.well-known/jwks.json"
    with httpx.Client(timeout=15.0) as client:
        resp = client.get(url)
        resp.raise_for_status()
        _jwks_cache = resp.json()
        return _jwks_cache


def verify_token(token: str) -> AuthUser:
    settings = get_settings()
    if not settings.auth_enabled:
        return AuthUser(user_id="demo", email="demo@local")

    try:
        header = jwt.get_unverified_header(token)
        jwks = _fetch_jwks()
        key = next((k for k in jwks.get("keys", []) if k.get("kid") == header.get("kid")), None)
        if not key:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid token key")

        claims = jwt.decode(
            token,
            key,
            algorithms=["RS256"],
            issuer=_issuer(),
            options={"verify_aud": False},
        )
        cid = claims.get("client_id") or claims.get("aud")
        if cid != settings.cognito_client_id:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid token audience")
        if claims.get("token_use") not in ("access", "id"):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")
    except JWTError as exc:
        logger.debug("JWT verification failed: %s", exc)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token") from exc

    user_id = claims.get("sub") or claims.get("cognito:username")
    if not user_id:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Token missing subject")

    return AuthUser(user_id=str(user_id), email=str(claims.get("email") or ""))
