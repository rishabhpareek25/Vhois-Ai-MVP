from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth.cognito import AuthUser, verify_token
from app.config import get_settings

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> AuthUser:
    settings = get_settings()
    if not settings.auth_enabled:
        return AuthUser(user_id="demo", email="demo@local")
    if not creds or creds.scheme.lower() != "bearer":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return verify_token(creds.credentials)
