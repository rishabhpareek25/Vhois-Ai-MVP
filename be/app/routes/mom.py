from fastapi import APIRouter, Depends

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.schemas import (
    CallInsightsGenerateRequest,
    CustomPromptRequest,
    MomFormatRequest,
    MomGenerateRequest,
    MomResponse,
    MomUpdateRequest,
    MomUpdateResponse,
    MomVersionsResponse,
)
from app.services.job_service import job_service

router = APIRouter(prefix="/jobs", tags=["mom"])


@router.post("/{job_id}/mom/generate", response_model=MomResponse)
def generate_mom(
    job_id: str, request: MomGenerateRequest, user: AuthUser = Depends(get_current_user)
) -> MomResponse:
    return job_service.generate_mom(job_id, request, user.user_id)


@router.get("/{job_id}/mom", response_model=MomResponse)
def get_mom(job_id: str, user: AuthUser = Depends(get_current_user)) -> MomResponse:
    return job_service.get_mom(job_id, user.user_id)


@router.patch("/{job_id}/mom", response_model=MomUpdateResponse)
def update_mom(
    job_id: str, request: MomUpdateRequest, user: AuthUser = Depends(get_current_user)
) -> MomUpdateResponse:
    return job_service.update_mom_user_edits(
        job_id, user.user_id, request.versionId, request.userEdits
    )


@router.get("/{job_id}/mom/versions", response_model=MomVersionsResponse)
def get_mom_versions(job_id: str, user: AuthUser = Depends(get_current_user)) -> MomVersionsResponse:
    return job_service.get_mom_versions(job_id, user.user_id)


@router.get("/{job_id}/mom/versions/{version_id}", response_model=MomResponse)
def get_mom_version(job_id: str, version_id: str, user: AuthUser = Depends(get_current_user)) -> MomResponse:
    return job_service.get_mom_version(job_id, version_id, user.user_id)


@router.post("/{job_id}/mom/format", response_model=MomResponse)
def generate_mom_format(
    job_id: str, request: MomFormatRequest, user: AuthUser = Depends(get_current_user)
) -> MomResponse:
    return job_service.generate_mom_format(job_id, request, user.user_id)


@router.post("/{job_id}/mom/custom", response_model=MomResponse)
def generate_custom_content(
    job_id: str, request: CustomPromptRequest, user: AuthUser = Depends(get_current_user)
) -> MomResponse:
    return job_service.generate_custom_content(job_id, request, user.user_id)


@router.post("/{job_id}/insights/custom", response_model=MomResponse)
def generate_custom_insights(
    job_id: str, request: CustomPromptRequest, user: AuthUser = Depends(get_current_user)
) -> MomResponse:
    return job_service.generate_custom_insights(job_id, request, user.user_id)


@router.post("/{job_id}/insights/generate", response_model=MomResponse)
def generate_call_insights(
    job_id: str, request: CallInsightsGenerateRequest, user: AuthUser = Depends(get_current_user)
) -> MomResponse:
    return job_service.generate_call_insights(job_id, request, user.user_id)
