import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.dynamodb_setup import ensure_jobs_table
from app.bedrock_setup import probe_bedrock
from app.transcription_setup import validate_transcription_api_url
from app.s3_setup import ensure_bucket_cors
from app.routes import auth, bot, features, jobs, live, mom, speakers, transcript
from app.schemas import HealthResponse

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if settings.dynamodb_auto_create:
        try:
            ensure_jobs_table()
        except Exception as exc:
            logger.error("DynamoDB table setup failed: %s", exc)
    if settings.s3_auto_configure_cors:
        try:
            ensure_bucket_cors()
        except Exception as exc:
            logger.error("S3 CORS setup failed: %s", exc)
    validate_transcription_api_url()
    probe_bedrock()
    yield


app = FastAPI(title="Vhois Demo Backend", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(features.router, prefix="/api")
app.include_router(jobs.router, prefix="/api")
app.include_router(transcript.router, prefix="/api")
app.include_router(speakers.router, prefix="/api")
app.include_router(mom.router, prefix="/api")
app.include_router(live.router, prefix="/api")
app.include_router(bot.router, prefix="/api")


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    errors = settings.validate_for_runtime()
    return HealthResponse(
        status="ok" if not errors else "degraded",
        service="vhois-demo-backend",
        ready=len(errors) == 0,
        configErrors=errors,
    )
