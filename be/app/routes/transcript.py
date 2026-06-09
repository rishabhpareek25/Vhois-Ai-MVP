from fastapi import APIRouter, Depends

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.schemas import TranscriptResponse
from app.services.job_service import job_service

router = APIRouter(prefix="/jobs", tags=["transcript"])


@router.get("/{job_id}/transcript", response_model=TranscriptResponse)
def get_transcript(job_id: str, user: AuthUser = Depends(get_current_user)) -> TranscriptResponse:
    return job_service.get_transcript(job_id, user.user_id)
