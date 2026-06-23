from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from app.auth.deps import get_current_user
from app.auth.cognito import AuthUser
from app.schemas import (
    AudioUrlResponse,
    DeleteJobResponse,
    ImportLiveRequest,
    ImportLiveResponse,
    JobListResponse,
    JobStatusResponse,
    RawJsonResponse,
    RenameJobRequest,
    RenameJobResponse,
    StartJobResponse,
    UploadUrlRequest,
    UploadUrlResponse,
)
from app.services.job_service import job_service

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("/upload-url", response_model=UploadUrlResponse)
def create_upload_url(
    request: UploadUrlRequest, user: AuthUser = Depends(get_current_user)
) -> UploadUrlResponse:
    try:
        return job_service.create_upload_url(request, user.user_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/import-live", response_model=ImportLiveResponse)
def import_live(
    request: ImportLiveRequest, user: AuthUser = Depends(get_current_user)
) -> ImportLiveResponse:
    try:
        return job_service.import_live(request, user.user_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post("/{job_id}/start", response_model=StartJobResponse)
async def start_job(job_id: str, user: AuthUser = Depends(get_current_user)) -> StartJobResponse:
    return await job_service.start_job(job_id, user.user_id)


@router.get("/{job_id}/status", response_model=JobStatusResponse)
async def get_job_status(
    job_id: str, user: AuthUser = Depends(get_current_user)
) -> JobStatusResponse:
    return await job_service.get_status(job_id, user.user_id)


@router.get("/{job_id}/audio-url", response_model=AudioUrlResponse)
def get_audio_url(job_id: str, user: AuthUser = Depends(get_current_user)) -> AudioUrlResponse:
    return job_service.get_audio_url(job_id, user.user_id)


@router.get("/{job_id}/audio")
def stream_audio(job_id: str, user: AuthUser = Depends(get_current_user)) -> Response:
    data, content_type = job_service.stream_audio(job_id, user.user_id)
    return Response(content=data, media_type=content_type, headers={"Cache-Control": "private, max-age=3600"})


@router.get("", response_model=JobListResponse)
def list_jobs(user: AuthUser = Depends(get_current_user)) -> JobListResponse:
    return job_service.list_jobs(user.user_id)


@router.get("/{job_id}/raw", response_model=RawJsonResponse)
def get_raw_json(job_id: str, user: AuthUser = Depends(get_current_user)) -> RawJsonResponse:
    return job_service.get_raw_json(job_id, user.user_id)


@router.patch("/{job_id}", response_model=RenameJobResponse)
def rename_job(
    job_id: str, request: RenameJobRequest, user: AuthUser = Depends(get_current_user)
) -> RenameJobResponse:
    return job_service.rename_job(job_id, request.fileName, user.user_id)


@router.delete("/{job_id}", response_model=DeleteJobResponse)
def delete_job(job_id: str, user: AuthUser = Depends(get_current_user)) -> DeleteJobResponse:
    return job_service.delete_job(job_id, user.user_id)
