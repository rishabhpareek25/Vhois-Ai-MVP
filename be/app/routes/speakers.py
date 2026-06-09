from fastapi import APIRouter, Depends

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.schemas import SpeakerMapResponse, SpeakerMapUpdateRequest
from app.services.job_service import job_service

router = APIRouter(prefix="/jobs", tags=["speakers"])


@router.patch("/{job_id}/speakers", response_model=SpeakerMapResponse)
def update_speakers(
    job_id: str, request: SpeakerMapUpdateRequest, user: AuthUser = Depends(get_current_user)
) -> SpeakerMapResponse:
    return job_service.update_speakers(job_id, request.speakerMap, user.user_id)
