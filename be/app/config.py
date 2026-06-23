import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
# .env wins over stale shell exports (e.g. old BEDROCK_MODEL_ID)
load_dotenv(_ENV_PATH, override=True)


def _env(name: str, default: str = "") -> str:
    return (os.getenv(name) or default).strip()


def _env_bool(name: str, default: bool = False) -> bool:
    val = _env(name).lower()
    if not val:
        return default
    return val in ("1", "true", "yes", "on")


class Settings:
    app_env: str
    aws_region: str
    bedrock_region: str
    aws_access_key_id: str
    aws_secret_access_key: str
    aws_session_token: str
    s3_bucket: str
    dynamodb_table: str
    transcription_api_url: str
    transcription_api_key: str
    bedrock_model_id: str
    bedrock_fallback_model_ids: list[str]
    bedrock_auto_select: bool
    bedrock_use_converse: bool
    frontend_origin: str
    backend_host: str
    backend_port: int
    cors_origins: list[str]
    recall_api_key: str

    def __init__(self) -> None:
        self.app_env = _env("APP_ENV", "demo")
        self.aws_region = _env("AWS_REGION", "ap-south-1")
        self.bedrock_region = _env("BEDROCK_REGION", self.aws_region)
        self.aws_access_key_id = _env("AWS_ACCESS_KEY_ID")
        self.aws_secret_access_key = _env("AWS_SECRET_ACCESS_KEY")
        self.aws_session_token = _env("AWS_SESSION_TOKEN")

        # AWS_S3_BUCKET (preferred) or legacy S3_BUCKET
        self.s3_bucket = _env("AWS_S3_BUCKET") or _env("S3_BUCKET")
        self.dynamodb_table = _env("DYNAMODB_TABLE", "VhoisDemoJobs")
        self.dynamodb_auto_create = _env_bool("DYNAMODB_AUTO_CREATE_TABLE", True)
        self.transcription_api_url = (
            _env("TRANSCRIPTION_API_URL") or _env("PROXY_BASE_URL")
        ).rstrip("/")
        self.transcription_api_key = _env("TRANSCRIPTION_API_KEY") or _env("PROXY_API_KEY")
        # Default: cheap foundation model (Nova Lite); fallbacks try other AWS models
        from app.bedrock_model import default_primary_model_for_region

        self.bedrock_model_id = _env(
            "BEDROCK_MODEL_ID",
            default_primary_model_for_region(self.bedrock_region),
        )
        self.bedrock_fallback_model_ids = [
            m.strip()
            for m in _env("BEDROCK_FALLBACK_MODEL_IDS", "").split(",")
            if m.strip()
        ]
        self.bedrock_auto_select = _env_bool("BEDROCK_AUTO_SELECT", True)
        self.bedrock_use_converse = _env_bool("BEDROCK_USE_CONVERSE", True)

        # Bedrock Mantle (OpenAI-compatible; bypasses model catalog)
        self.bedrock_mantle_api_key = _env("BEDROCK_MANTLE_API_KEY") or _env("BEDROCK_API_KEY")
        self.bedrock_mantle_model = _env("BEDROCK_MANTLE_MODEL")
        default_mantle_base = f"https://bedrock-mantle.{self.bedrock_region}.api.aws/v1"
        self.bedrock_mantle_base_url = _env("BEDROCK_MANTLE_BASE_URL", default_mantle_base)
        self.bedrock_mantle_max_tokens = int(_env("BEDROCK_MANTLE_MAX_TOKENS", "4096"))
        self.bedrock_mantle_temperature = float(_env("BEDROCK_MANTLE_TEMPERATURE", "0.2"))

        self.frontend_origin = _env("FRONTEND_ORIGIN")
        self.backend_host = _env("BACKEND_HOST", "127.0.0.1")
        self.backend_port = int(_env("BACKEND_PORT", "8000"))
        self.recall_api_key = _env("RECALL_API_KEY")

        origins: list[str] = []
        for part in self.frontend_origin.split(","):
            o = part.strip().rstrip("/")
            if o:
                origins.append(o)
        if self.app_env == "demo":
            origins.append("http://localhost:5173")
            origins.append("http://127.0.0.1:5173")
        self.cors_origins = list(dict.fromkeys(origins))

        self.s3_cors_origins_extra = [
            o.strip().rstrip("/")
            for o in _env("S3_CORS_ORIGINS_EXTRA", "").split(",")
            if o.strip()
        ]
        self.s3_auto_configure_cors = _env_bool("S3_AUTO_CONFIGURE_CORS", True)

        self.cognito_region = _env("COGNITO_REGION", self.aws_region)
        self.cognito_user_pool_id = _env("COGNITO_USER_POOL_ID")
        self.cognito_client_id = _env("COGNITO_CLIENT_ID")
        self.cognito_client_secret = _env("COGNITO_CLIENT_SECRET")
        self.cognito_domain = _env("COGNITO_DOMAIN").rstrip("/")
        self.cognito_redirect_uri = _env("COGNITO_REDIRECT_URI")
        self.cognito_logout_uri = _env("COGNITO_LOGOUT_URI", self.cognito_redirect_uri.rsplit("/", 1)[0] if self.cognito_redirect_uri else "")
        self.cognito_scopes = _env("COGNITO_SCOPES", "openid email profile")
        self.auth_enabled = _env_bool(
            "AUTH_ENABLED",
            bool(self.cognito_user_pool_id and self.cognito_client_id and self.cognito_domain),
        )

        self.feature_unlock_version = int(_env("FEATURE_UNLOCK_VERSION", "1"))
        self.feature_code_live_stream = _env("FEATURE_CODE_LIVE_STREAM", "vhois-live")
        self.feature_code_google_meet = _env("FEATURE_CODE_GOOGLE_MEET", "vhois-meet")

    @property
    def uses_explicit_aws_keys(self) -> bool:
        return bool(self.aws_access_key_id and self.aws_secret_access_key)

    @property
    def bedrock_uses_mantle(self) -> bool:
        return bool(self.bedrock_mantle_api_key)

    def validate_for_runtime(self) -> list[str]:
        """Return list of configuration errors (empty if OK)."""
        errors: list[str] = []
        if not self.s3_bucket:
            errors.append("AWS_S3_BUCKET (or S3_BUCKET) is required")
        if not self.dynamodb_table:
            errors.append("DYNAMODB_TABLE is required")
        if not self.transcription_api_url:
            errors.append("TRANSCRIPTION_API_URL is required")
        if not self.transcription_api_key:
            errors.append("TRANSCRIPTION_API_KEY is required")
        if not self.uses_explicit_aws_keys:
            # IAM role / instance profile is fine when keys omitted
            pass
        return errors


@lru_cache
def get_settings() -> Settings:
    return Settings()
