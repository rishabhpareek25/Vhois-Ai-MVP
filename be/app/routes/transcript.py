from fastapi import APIRouter, Depends

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.schemas import TranscriptResponse, TranscriptUpdateRequest, TranscriptUpdateResponse
from app.services.job_service import job_service

router = APIRouter(prefix="/jobs", tags=["transcript"])


@router.get("/{job_id}/transcript", response_model=TranscriptResponse)
def get_transcript(job_id: str, user: AuthUser = Depends(get_current_user)) -> TranscriptResponse:
    return job_service.get_transcript(job_id, user.user_id)


@router.patch("/{job_id}/transcript", response_model=TranscriptUpdateResponse)
def update_transcript(
    job_id: str,
    request: TranscriptUpdateRequest,
    user: AuthUser = Depends(get_current_user),
) -> TranscriptUpdateResponse:
    payload = request.model_dump(exclude_unset=True)
    segments_data = None
    if request.segments is not None:
        segments_data = [s.model_dump() for s in request.segments]
    result = job_service.update_transcript(
        job_id,
        user.user_id,
        payload.get("speakerMap"),
        segments_data,
    )
    return TranscriptUpdateResponse(**result)


@router.post("/{job_id}/transcript/translate", response_model=TranscriptResponse)
def translate_transcript(job_id: str, user: AuthUser = Depends(get_current_user)) -> TranscriptResponse:
    return job_service.translate_transcript(job_id, user.user_id)
