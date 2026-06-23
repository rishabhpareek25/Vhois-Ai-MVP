import logging
import re
import uuid
from typing import Any, Optional

from fastapi import HTTPException
from pydantic import ValidationError

logger = logging.getLogger(__name__)

from app.schemas import (
    CallInsightsData,
    CallInsightsGenerateRequest,
    DeleteJobResponse,
    ImportLiveRequest,
    ImportLiveResponse,
    JobListItem,
    JobListResponse,
    JobStatusResponse,
    MomContent,
    MomFormatRequest,
    MomGenerateRequest,
    MomResponse,
    MomUpdateResponse,
    MomUserEdits,
    CustomPromptRequest,
    RawJsonResponse,
    RenameJobResponse,
    SpeakerMapResponse,
    SpeakerMode,
    StartJobResponse,
    TranscriptResponse,
    UploadUrlRequest,
    UploadUrlResponse,
    speaker_fields_for_job,
)
from app.user_errors import ai_generation_error, sanitize_client_detail
from app.services.bedrock_service import bedrock_service
from app.services.dynamodb_service import dynamodb_service
from app.services.transcription_client import transcription_client
from app.services.s3_service import s3_service
from app.services.transcript_service import (
    build_compact_transcript_text,
    enrich_transcript_segments,
    english_only_speaker_map,
    extract_self_introduced_names,
    extract_unique_speakers,
    merge_consecutive_segments,
    merge_speaker_maps,
    remap_mom_speaker_names,
)


def sanitize_filename(filename: str) -> str:
    name = filename.strip().replace("\\", "/").split("/")[-1]
    name = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    return name or "audio.bin"


def generate_job_id() -> str:
    return f"demo_{uuid.uuid4().hex}"


def _safe_mom_content(mom_data: Any) -> MomContent:
    if not isinstance(mom_data, dict):
        return MomContent()
    try:
        return MomContent(**mom_data)
    except ValidationError as exc:
        logger.error(f"Failed to parse MomContent from AI output: {exc}")
        return MomContent()


def _transcription_job_id(job: dict[str, Any]) -> str | None:
    return job.get("transcriptionJobId") or job.get("proxyJobId")


def _transcription_status(job: dict[str, Any]) -> str | None:
    return job.get("transcriptionStatus") or job.get("proxyStatus")


def _raw_source_key(job: dict[str, Any]) -> str | None:
    return job.get("rawSourceS3Key") or job.get("rawProxyResponseS3Key")


class JobService:
    def create_upload_url(self, request: UploadUrlRequest, user_id: str) -> UploadUrlResponse:
        if not s3_service.bucket:
            raise HTTPException(status_code=500, detail="S3 bucket is not configured")

        job_id = generate_job_id()
        safe_name = sanitize_filename(request.fileName)
        audio_key = f"uploads/{user_id}/{job_id}/input/{safe_name}"

        item: dict[str, Any] = {
            "jobId": job_id,
            "userId": user_id,
            "status": "UPLOAD_URL_CREATED",
            "fileName": request.fileName,
            "contentType": request.contentType,
            "language": request.language,
            "audioS3Key": audio_key,
            "transcriptionJobId": None,
            "transcriptionStatus": None,
            "transcriptS3Key": None,
            "rawSourceS3Key": None,
            "momS3Key": None,
            "speakerMap": {},
            "errorMessage": None,
            **speaker_fields_for_job(
                request.speakerMode,
                request.numSpeakers,
                request.minSpeakers,
                request.maxSpeakers,
            ),
        }

        dynamodb_service.create_job(item)
        upload_url = s3_service.generate_presigned_put_url(
            audio_key, request.contentType, expires_in=600
        )

        return UploadUrlResponse(
            jobId=job_id,
            uploadUrl=upload_url,
            s3Key=audio_key,
            expiresIn=600,
        )

    def import_live(self, request: ImportLiveRequest, user_id: str) -> ImportLiveResponse:
        if not s3_service.bucket:
            raise HTTPException(status_code=500, detail="S3 bucket is not configured")

        job_id = generate_job_id()
        safe_name = sanitize_filename(request.fileName)
        audio_key = f"uploads/{user_id}/{job_id}/input/{safe_name}"
        transcript_key = f"jobs/{user_id}/{job_id}/result/transcript.json"

        # Transform raw live transcript format if needed, or save directly
        s3_service.put_json(transcript_key, request.transcript)

        item: dict[str, Any] = {
            "jobId": job_id,
            "userId": user_id,
            "status": "TRANSCRIPT_READY",
            "fileName": request.fileName,
            "contentType": "audio/webm",
            "language": request.language,
            "speakerMode": "auto",
            "audioS3Key": audio_key,
            "transcriptionJobId": None,
            "transcriptionStatus": "succeeded",
            "transcriptS3Key": transcript_key,
            "rawSourceS3Key": transcript_key, # we can use transcript_key as raw fallback
            "momS3Key": None,
            "speakerMap": {},
            "errorMessage": None,
        }

        # Auto-detect speakers synchronously or let it be empty initially
        speaker_map = {}
        if request.transcript:
            try:
                speaker_map = self._auto_detect_speakers(job_id, request.transcript, speaker_map)
                item["speakerMap"] = speaker_map
            except Exception as exc:
                logger.warning("Speaker auto-detect skipped for live import %s: %s", job_id, exc)

        dynamodb_service.create_job(item)
        upload_url = s3_service.generate_presigned_put_url(
            audio_key, "audio/webm", expires_in=600
        )

        return ImportLiveResponse(
            jobId=job_id,
            uploadUrl=upload_url,
            audioS3Key=audio_key,
            transcriptS3Key=transcript_key
        )

    def _get_job_or_404(self, job_id: str) -> dict[str, Any]:
        job = dynamodb_service.get_job(job_id)
        if not job:
            raise HTTPException(status_code=404, detail=f"Job not found: {job_id}")
        return job

    def _get_job_for_user(self, job_id: str, user_id: str) -> dict[str, Any]:
        job = self._get_job_or_404(job_id)
        owner = job.get("userId")
        if owner != user_id:
            raise HTTPException(status_code=403, detail="Access denied")
        return job

    @staticmethod
    def _build_transcription_payload(job: dict[str, Any], presigned_get_url: str) -> dict[str, Any]:
        language = job.get("language")
        if not language:
            raise HTTPException(status_code=400, detail="Job is missing transcription language")

        payload: dict[str, Any] = {
            "url": presigned_get_url,
            "language": language,
            "task": "transcribe",
        }

        speaker_mode = job.get("speakerMode", "auto")
        if speaker_mode == "exact" and job.get("numSpeakers") is not None:
            payload["numSpeakers"] = job["numSpeakers"]
        elif speaker_mode == "range":
            if job.get("minSpeakers") is not None:
                payload["minSpeakers"] = job["minSpeakers"]
            if job.get("maxSpeakers") is not None:
                payload["maxSpeakers"] = job["maxSpeakers"]
        elif speaker_mode == "auto":
            recall_count = job.get("recallParticipantCount")
            if isinstance(recall_count, int) and recall_count > 0:
                payload["numSpeakers"] = recall_count

        return payload

    async def start_job(self, job_id: str, user_id: str) -> StartJobResponse:
        job = self._get_job_for_user(job_id, user_id)
        audio_key = job.get("audioS3Key")
        if not audio_key:
            raise HTTPException(status_code=400, detail="Job has no audio upload key")

        if not s3_service.object_exists(audio_key):
            dynamodb_service.update_job(
                job_id,
                {
                    "status": "FAILED",
                    "errorMessage": "Audio file was never uploaded to storage. Please record or upload the file again.",
                },
            )
            raise HTTPException(
                status_code=400,
                detail="Audio file not uploaded yet. Re-upload the recording before starting transcription.",
            )

        presigned_get_url = s3_service.generate_presigned_get_url(audio_key, expires_in=18000)
        payload = self._build_transcription_payload(job, presigned_get_url)
        logger.info(
            "Transcription payload for job %s: language=%s numSpeakers=%s minSpeakers=%s maxSpeakers=%s",
            job_id,
            payload.get("language"),
            payload.get("numSpeakers"),
            payload.get("minSpeakers"),
            payload.get("maxSpeakers"),
        )

        try:
            api_response = await transcription_client.start_job(payload)
        except Exception as exc:
            dynamodb_service.update_job(
                job_id,
                {
                    "status": "FAILED",
                    "errorMessage": f"Failed to start transcription job: {exc}",
                },
            )
            detail = sanitize_client_detail(str(exc) if str(exc) else "Failed to start transcription job")
            raise HTTPException(status_code=502, detail=detail) from exc

        transcription_job_id = api_response.get("job_id") if api_response else None
        transcription_status = api_response.get("status", "queued") if api_response else "queued"
        dynamodb_service.update_job(
            job_id,
            {
                "status": "PROCESSING_TRANSCRIPTION",
                "transcriptionJobId": transcription_job_id,
                "transcriptionStatus": transcription_status,
            },
        )

        return StartJobResponse(
            jobId=job_id,
            status="PROCESSING_TRANSCRIPTION",
            transcriptionJobId=transcription_job_id or "",
            message="Transcription job started.",
        )

    def _load_transcript_segments(self, job: dict[str, Any]) -> list[dict[str, Any]]:
        transcript_key = job.get("transcriptS3Key")
        if not transcript_key:
            return []
        try:
            segments = s3_service.get_json(transcript_key)
        except FileNotFoundError:
            return []
        return segments if isinstance(segments, list) else []

    def _auto_detect_speakers(self, job_id: str, segments: list[dict[str, Any]], speaker_map: dict[str, str]) -> dict[str, str]:
        merged = merge_consecutive_segments(segments)
        updated = merge_speaker_maps(speaker_map, extract_self_introduced_names(merged))
        updated = english_only_speaker_map(updated)
        compact = build_compact_transcript_text(merged, updated)
        speaker_ids = extract_unique_speakers(merged)
        if compact.strip() and speaker_ids:
            try:
                detected = bedrock_service.detect_speaker_names(compact, speaker_ids)
                updated = merge_speaker_maps(updated, detected)
            except Exception as exc:
                logger.warning("Speaker auto-detect failed for %s: %s", job_id, exc)
        dynamodb_service.update_job(job_id, {"speakerMap": updated, "speakerDetectDone": True})
        return updated

    def translate_transcript(self, job_id: str, user_id: str) -> TranscriptResponse:
        job = self._get_job_for_user(job_id, user_id)
        transcript_key = job.get("transcriptS3Key")
        if not transcript_key:
            raise HTTPException(status_code=400, detail="Transcript not available yet")

        try:
            segments = s3_service.get_json(transcript_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="Transcript file not found") from exc

        if not isinstance(segments, list) or not segments:
            raise HTTPException(status_code=400, detail="Transcript is empty")

        try:
            translated = bedrock_service.translate_transcript_segments(segments)
        except Exception as exc:
            logger.error("Transcript translation failed for %s: %s", job_id, exc)
            raise HTTPException(
                status_code=502,
                detail=f"Translation failed: {exc}",
            ) from exc

        s3_service.put_json(transcript_key, translated)
        speaker_map = english_only_speaker_map(job.get("speakerMap") or {})
        speaker_map = self._auto_detect_speakers(job_id, translated, speaker_map)
        enriched = enrich_transcript_segments(translated, speaker_map)

        return TranscriptResponse(
            jobId=job_id,
            status=job.get("status", "TRANSCRIPT_READY"),
            speakerMap=speaker_map,
            transcript=enriched,
        )

    async def get_status(self, job_id: str, user_id: str) -> JobStatusResponse:
        job = self._get_job_for_user(job_id, user_id)
        status = job.get("status", "UNKNOWN")

        if status == "PROCESSING_TRANSCRIPTION" and _transcription_job_id(job):
            try:
                api_response = await transcription_client.poll_job(_transcription_job_id(job))
            except Exception as exc:
                dynamodb_service.update_job(
                    job_id,
                    {
                        "status": "FAILED",
                        "errorMessage": f"Failed to poll transcription job: {exc}",
                    },
                )
                return JobStatusResponse(
                    jobId=job_id,
                    status="FAILED",
                    errorMessage=f"Failed to poll transcription job: {exc}",
                )

            transcription_status = api_response.get("status", "processing")
            if transcription_status in ("queued", "processing"):
                dynamodb_service.update_job(job_id, {"transcriptionStatus": transcription_status})
                return JobStatusResponse(
                    jobId=job_id,
                    status="PROCESSING_TRANSCRIPTION",
                    progressMessage="Diarization and transcription are running.",
                )

            if transcription_status == "succeeded":
                uid = job.get("userId") or user_id
                raw_key = f"jobs/{uid}/{job_id}/result/raw_source_response.json"
                transcript_key = f"jobs/{uid}/{job_id}/result/transcript.json"
                result = api_response.get("result") or []
                s3_service.put_json(raw_key, api_response)
                s3_service.put_json(transcript_key, result)
                speaker_map = job.get("speakerMap") or {}
                if isinstance(result, list) and result:
                    try:
                        speaker_map = self._auto_detect_speakers(job_id, result, speaker_map)
                    except Exception as exc:
                        logger.warning("Speaker auto-detect skipped for %s: %s", job_id, exc)
                dynamodb_service.update_job(
                    job_id,
                    {
                        "status": "TRANSCRIPT_READY",
                        "transcriptionStatus": "succeeded",
                        "transcriptS3Key": transcript_key,
                        "rawSourceS3Key": raw_key,
                        "speakerMap": speaker_map,
                    },
                )
                return JobStatusResponse(
                    jobId=job_id,
                    status="TRANSCRIPT_READY",
                    progressMessage="Transcript is ready.",
                )

            if transcription_status == "failed":
                error_message = api_response.get("error") or "Transcription failed"
                dynamodb_service.update_job(
                    job_id,
                    {
                        "status": "FAILED",
                        "transcriptionStatus": "failed",
                        "errorMessage": error_message,
                    },
                )
                return JobStatusResponse(
                    jobId=job_id,
                    status="FAILED",
                    errorMessage=error_message,
                )

        if status == "FAILED":
            return JobStatusResponse(
                jobId=job_id,
                status="FAILED",
                errorMessage=job.get("errorMessage") or "Job failed",
            )

        if status == "TRANSCRIPT_READY":
            return JobStatusResponse(
                jobId=job_id,
                status="TRANSCRIPT_READY",
                progressMessage="Transcript is ready.",
            )

        if status == "MOM_READY":
            return JobStatusResponse(
                jobId=job_id,
                status="MOM_READY",
                progressMessage="Minutes of meeting are ready.",
            )

        return JobStatusResponse(
            jobId=job_id,
            status=status,
            progressMessage="Waiting for next step.",
        )

    def get_transcript(self, job_id: str, user_id: str) -> TranscriptResponse:
        job = self._get_job_for_user(job_id, user_id)
        transcript_key = job.get("transcriptS3Key")
        if not transcript_key:
            raise HTTPException(status_code=404, detail="Transcript not available yet")

        try:
            segments = s3_service.get_json(transcript_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="Transcript file not found") from exc

        if not isinstance(segments, list):
            segments = []

        speaker_map = job.get("speakerMap") or {}
        if not job.get("speakerDetectDone") and segments:
            speaker_map = self._auto_detect_speakers(job_id, segments, speaker_map)
            job = self._get_job_for_user(job_id, user_id)

        enriched = enrich_transcript_segments(segments, speaker_map)

        return TranscriptResponse(
            jobId=job_id,
            status=job.get("status", "TRANSCRIPT_READY"),
            speakerMap=speaker_map,
            transcript=enriched,
        )

    def update_speakers(
        self, job_id: str, speaker_map: dict[str, str], user_id: str
    ) -> SpeakerMapResponse:
        job = self._get_job_for_user(job_id, user_id)
        if not isinstance(speaker_map, dict):
            raise HTTPException(status_code=400, detail="speakerMap must be an object")

        updated = dynamodb_service.update_job(job_id, {"speakerMap": speaker_map})
        new_map = updated.get("speakerMap", {})

        mom_key = job.get("momS3Key")
        if mom_key:
            try:
                mom_data = s3_service.get_json(mom_key)
                if isinstance(mom_data, dict):
                    remapped = remap_mom_speaker_names(mom_data, new_map)
                    s3_service.put_json(mom_key, remapped)
            except FileNotFoundError:
                pass

        return SpeakerMapResponse(jobId=job_id, speakerMap=new_map)

    def update_transcript(
        self,
        job_id: str,
        user_id: str,
        speaker_map: dict[str, str] | None,
        segments: list[dict[str, Any]] | None,
    ) -> dict[str, Any]:
        from datetime import datetime, timezone

        job = self._get_job_for_user(job_id, user_id)
        transcript_key = job.get("transcriptS3Key")
        if not transcript_key:
            raise HTTPException(status_code=400, detail="Transcript not available yet")

        new_map = dict(job.get("speakerMap") or {})
        if speaker_map is not None:
            if not isinstance(speaker_map, dict):
                raise HTTPException(status_code=400, detail="speakerMap must be an object")
            cleaned = {}
            for k, v in speaker_map.items():
                if isinstance(k, str) and k.startswith("SPEAKER_") and isinstance(v, str):
                    cleaned[k] = v.strip()
            new_map = cleaned
            dynamodb_service.update_job(job_id, {"speakerMap": new_map})

        if segments is not None:
            stored: list[dict[str, Any]] = []
            for seg in segments:
                stored.append(
                    {
                        "start": float(seg.get("start", 0)),
                        "end": float(seg.get("end", 0)),
                        "speaker": str(seg.get("speaker", "SPEAKER_00")),
                        "text": str(seg.get("text", "")).strip(),
                    }
                )
            s3_service.put_json(transcript_key, stored)

        mom_key = job.get("momS3Key")
        if mom_key and new_map:
            try:
                mom_data = s3_service.get_json(mom_key)
                if isinstance(mom_data, dict):
                    remapped = remap_mom_speaker_names(mom_data, new_map)
                    s3_service.put_json(mom_key, remapped)
            except Exception as exc:
                logger.warning("MOM remap after transcript save failed for %s: %s", job_id, exc)

        return {
            "jobId": job_id,
            "speakerMap": new_map,
            "savedAt": datetime.now(timezone.utc).isoformat(),
        }

    def generate_mom(self, job_id: str, request: MomGenerateRequest, user_id: str) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        transcript_key = job.get("transcriptS3Key")
        if not transcript_key:
            raise HTTPException(
                status_code=400, detail="Transcript must be ready before generating MOM"
            )

        try:
            segments = s3_service.get_json(transcript_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="Transcript file not found") from exc

        if not isinstance(segments, list):
            segments = []

        speaker_map = job.get("speakerMap") or {}
        merged = merge_consecutive_segments(segments)
        compact_text = build_compact_transcript_text(merged, speaker_map)
        if not compact_text.strip():
            raise HTTPException(status_code=400, detail="Transcript is empty")

        try:
            from datetime import datetime, timezone
            mom_data = bedrock_service.generate_mom(
                compact_text,
                request=request
            )
        except Exception as exc:
            raise HTTPException(status_code=502, detail=ai_generation_error(exc)) from exc

        versions = job.get("momVersions") or []
        version_num = len(versions) + 1
        version_label = f"v{version_num}"
        version_id = uuid.uuid4().hex[:12]
        
        uid = job.get("userId") or user_id
        mom_key = f"jobs/{uid}/{job_id}/result/mom_{version_id}.json"
        
        # Inject metadata into the mom_data for frontend convenience
        mom_data["_meta"] = {
            "id": version_id,
            "version": version_label,
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "templateKey": request.templateKey,
            "outputFormat": request.outputFormat
        }
        
        s3_service.put_json(mom_key, mom_data)
        
        versions.insert(0, mom_data["_meta"])
        
        dynamodb_service.update_job(
            job_id,
            {"status": "MOM_READY", "momS3Key": mom_key, "momVersions": versions[:20]}, # keep last 20
        )

        mom = _safe_mom_content(mom_data)
        return MomResponse(
            jobId=job_id,
            status="MOM_READY",
            mom=mom,
            versionMeta=mom_data.get("_meta"),
        )

    def generate_mom_format(
        self, job_id: str, request: MomFormatRequest, user_id: str
    ) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        segments = self._load_transcript_segments(job)
        if not segments:
            raise HTTPException(status_code=400, detail="Transcript must be ready")

        speaker_map = job.get("speakerMap") or {}
        compact_text = build_compact_transcript_text(segments, speaker_map)
        try:
            fmt = bedrock_service.generate_format(compact_text, request.formatType)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=ai_generation_error(exc)) from exc

        mom_data: dict[str, Any] = {}
        mom_key = job.get("momS3Key")
        if mom_key:
            try:
                existing = s3_service.get_json(mom_key)
                if isinstance(existing, dict):
                    mom_data = existing
            except FileNotFoundError:
                pass

        formats = list(mom_data.get("formats") or [])
        formats = [f for f in formats if isinstance(f, dict) and f.get("type") != fmt["type"]]
        formats.append(fmt)
        mom_data["formats"] = formats

        uid = job.get("userId") or user_id
        if not mom_key:
            mom_key = f"jobs/{uid}/{job_id}/result/mom.json"
        mom_data = remap_mom_speaker_names(mom_data, speaker_map)
        s3_service.put_json(mom_key, mom_data)
        dynamodb_service.update_job(job_id, {"status": "MOM_READY", "momS3Key": mom_key})

        mom = _safe_mom_content(mom_data)
        return MomResponse(jobId=job_id, status="MOM_READY", mom=mom)

    def _compact_text_for_job(self, job: dict[str, Any]) -> str:
        segments = self._load_transcript_segments(job)
        speaker_map = job.get("speakerMap") or {}
        return build_compact_transcript_text(segments, speaker_map)

    def _load_or_init_mom(self, job: dict[str, Any], user_id: str) -> tuple[dict[str, Any], str]:
        mom_key = job.get("momS3Key")
        mom_data: dict[str, Any] = {}
        uid = job.get("userId") or user_id
        if mom_key:
            try:
                existing = s3_service.get_json(mom_key)
                if isinstance(existing, dict):
                    mom_data = existing
            except FileNotFoundError:
                pass
        if not mom_key:
            mom_key = f"jobs/{uid}/{job['jobId']}/result/mom.json"
        return mom_data, mom_key

    def _resolve_mom_key(self, job: dict[str, Any], user_id: str, version_id: str | None) -> str:
        uid = job.get("userId") or user_id
        if version_id:
            return f"jobs/{uid}/{job['jobId']}/result/mom_{version_id}.json"
        mom_key = job.get("momS3Key")
        if not mom_key:
            raise HTTPException(status_code=404, detail="MOM not available yet")
        return mom_key

    def update_mom_user_edits(
        self,
        job_id: str,
        user_id: str,
        version_id: str | None,
        user_edits: MomUserEdits,
    ) -> MomUpdateResponse:
        from datetime import datetime, timezone

        job = self._get_job_for_user(job_id, user_id)
        mom_key = self._resolve_mom_key(job, user_id, version_id)

        try:
            mom_data = s3_service.get_json(mom_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="MOM file not found") from exc

        if not isinstance(mom_data, dict):
            raise HTTPException(status_code=500, detail="Invalid MOM data")

        mom_data["user_edits"] = user_edits.model_dump()
        speaker_map = job.get("speakerMap") or {}
        mom_data = remap_mom_speaker_names(mom_data, speaker_map)
        s3_service.put_json(mom_key, mom_data)

        mom = _safe_mom_content(mom_data)
        return MomUpdateResponse(
            jobId=job_id,
            mom=mom,
            savedAt=datetime.now(timezone.utc).isoformat(),
        )

    def generate_custom_content(
        self, job_id: str, request: CustomPromptRequest, user_id: str
    ) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        compact = self._compact_text_for_job(job)
        if not compact.strip():
            raise HTTPException(status_code=400, detail="Transcript is empty")
        try:
            data = bedrock_service.generate_custom_content(compact, request.prompt)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=ai_generation_error(exc)) from exc

        item = {
            "id": uuid.uuid4().hex[:12],
            "prompt": request.prompt,
            "title": str(data.get("title") or "Custom content"),
            "content": str(data.get("content") or ""),
        }
        mom_data, mom_key = self._load_or_init_mom(job, user_id)
        items = list(mom_data.get("custom_content") or [])
        items.insert(0, item)
        mom_data["custom_content"] = items[:10]
        speaker_map = job.get("speakerMap") or {}
        mom_data = remap_mom_speaker_names(mom_data, speaker_map)
        s3_service.put_json(mom_key, mom_data)
        dynamodb_service.update_job(job_id, {"status": "MOM_READY", "momS3Key": mom_key})
        return MomResponse(jobId=job_id, status="MOM_READY", mom=_safe_mom_content(mom_data))

    def generate_custom_insights(
        self, job_id: str, request: CustomPromptRequest, user_id: str
    ) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        compact = self._compact_text_for_job(job)
        if not compact.strip():
            raise HTTPException(status_code=400, detail="Transcript is empty")
        try:
            data = bedrock_service.generate_custom_insights(compact, request.prompt)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=ai_generation_error(exc)) from exc

        viz = data.get("visualizations") or []
        if not isinstance(viz, list):
            viz = []
        item = {
            "id": uuid.uuid4().hex[:12],
            "prompt": request.prompt,
            "title": str(data.get("title") or "Custom insights"),
            "summary": str(data.get("summary") or ""),
            "highlights": list(data.get("highlights") or []),
            "visualizations": viz,
        }
        mom_data, mom_key = self._load_or_init_mom(job, user_id)
        items = list(mom_data.get("custom_insights") or [])
        items.insert(0, item)
        mom_data["custom_insights"] = items[:10]
        speaker_map = job.get("speakerMap") or {}
        mom_data = remap_mom_speaker_names(mom_data, speaker_map)
        s3_service.put_json(mom_key, mom_data)
        dynamodb_service.update_job(job_id, {"status": "MOM_READY", "momS3Key": mom_key})
        return MomResponse(jobId=job_id, status="MOM_READY", mom=_safe_mom_content(mom_data))

    def generate_call_insights(
        self, job_id: str, request: CallInsightsGenerateRequest, user_id: str
    ) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        compact = self._compact_text_for_job(job)
        if not compact.strip():
            raise HTTPException(status_code=400, detail="Transcript is empty")
        try:
            data = bedrock_service.generate_call_insights(
                compact,
                insight_pack_key=request.insightPackKey,
                user_prompt=request.prompt,
                analysis_depth=request.analysisDepth,
                include_evidence=request.includeEvidenceSnippets,
                include_coaching=request.includeCoachingActions,
                include_risk_events=request.includeRiskEvents,
            )
        except Exception as exc:
            raise HTTPException(status_code=502, detail=ai_generation_error(exc)) from exc

        from datetime import datetime, timezone

        data["id"] = uuid.uuid4().hex[:12]
        data["generatedAt"] = datetime.now(timezone.utc).isoformat()
        data["packKey"] = request.insightPackKey

        mom_data, mom_key = self._load_or_init_mom(job, user_id)
        preserved_user_edits = mom_data.get("user_edits")
        mom_data["call_insights"] = data
        if preserved_user_edits:
            mom_data["user_edits"] = preserved_user_edits
        speaker_map = job.get("speakerMap") or {}
        mom_data = remap_mom_speaker_names(mom_data, speaker_map)
        s3_service.put_json(mom_key, mom_data)
        dynamodb_service.update_job(job_id, {"status": "MOM_READY", "momS3Key": mom_key})
        mom = _safe_mom_content(mom_data)
        return MomResponse(jobId=job_id, status="MOM_READY", mom=mom)

    def get_mom(self, job_id: str, user_id: str) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        mom_key = job.get("momS3Key")
        if not mom_key:
            raise HTTPException(status_code=404, detail="MOM not available yet")

        try:
            mom_data = s3_service.get_json(mom_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="MOM file not found") from exc

        speaker_map = job.get("speakerMap") or {}
        if isinstance(mom_data, dict):
            mom_data = remap_mom_speaker_names(mom_data, speaker_map)

        mom = _safe_mom_content(mom_data)
        return MomResponse(
            jobId=job_id,
            status=job.get("status", "MOM_READY"),
            mom=mom,
        )

    def get_mom_versions(self, job_id: str, user_id: str) -> dict[str, Any]:
        job = self._get_job_for_user(job_id, user_id)
        versions = job.get("momVersions") or []
        from app.schemas import MomVersionsResponse, MomVersionMetadata
        v_list = [MomVersionMetadata(**v) for v in versions]
        return MomVersionsResponse(jobId=job_id, versions=v_list)
        
    def get_mom_version(self, job_id: str, version_id: str, user_id: str) -> MomResponse:
        job = self._get_job_for_user(job_id, user_id)
        uid = job.get("userId") or user_id
        mom_key = f"jobs/{uid}/{job_id}/result/mom_{version_id}.json"
        
        try:
            mom_data = s3_service.get_json(mom_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="MOM version not found") from exc

        speaker_map = job.get("speakerMap") or {}
        if isinstance(mom_data, dict):
            mom_data = remap_mom_speaker_names(mom_data, speaker_map)

        mom = _safe_mom_content(mom_data)
        return MomResponse(
            jobId=job_id,
            status="MOM_READY",
            mom=mom,
        )

    def list_jobs(self, user_id: str) -> JobListResponse:
        items = dynamodb_service.list_jobs_for_user(user_id)
        items.sort(key=lambda x: x.get("createdAt", ""), reverse=True)
        jobs = [
            JobListItem(
                jobId=item["jobId"],
                fileName=item.get("fileName", ""),
                language=item.get("language", ""),
                status=item.get("status", ""),
                createdAt=item.get("createdAt", ""),
            )
            for item in items
            if "jobId" in item
        ]
        return JobListResponse(jobs=jobs)

    def get_raw_json(self, job_id: str, user_id: str) -> RawJsonResponse:
        job = self._get_job_for_user(job_id, user_id)
        raw_key = _raw_source_key(job)
        transcript_key = job.get("transcriptS3Key")

        if raw_key:
            try:
                data = s3_service.get_json(raw_key)
                return RawJsonResponse(jobId=job_id, data=data)
            except FileNotFoundError:
                pass

        if transcript_key:
            try:
                data = s3_service.get_json(transcript_key)
                return RawJsonResponse(jobId=job_id, data=data)
            except FileNotFoundError as exc:
                raise HTTPException(status_code=404, detail="Raw data not found") from exc

        raise HTTPException(status_code=404, detail="Raw data not available")

    def rename_job(self, job_id: str, file_name: str, user_id: str) -> RenameJobResponse:
        self._get_job_for_user(job_id, user_id)
        name = file_name.strip()
        if not name:
            raise HTTPException(status_code=400, detail="fileName is required")
        dynamodb_service.update_job(job_id, {"fileName": name})
        return RenameJobResponse(jobId=job_id, fileName=name)

    def get_audio_url(self, job_id: str, user_id: str) -> dict[str, Any]:
        job = self._get_job_for_user(job_id, user_id)
        audio_key = job.get("audioS3Key")
        if not audio_key:
            raise HTTPException(status_code=404, detail="No audio file for this job")
        if not s3_service.object_exists(audio_key):
            raise HTTPException(status_code=404, detail="Audio file not found in storage")
        expires_in = 18000
        url = s3_service.generate_presigned_get_url(audio_key, expires_in=expires_in)
        return {"jobId": job_id, "url": url, "expiresIn": expires_in}

    def stream_audio(self, job_id: str, user_id: str) -> tuple[bytes, str]:
        job = self._get_job_for_user(job_id, user_id)
        audio_key = job.get("audioS3Key")
        if not audio_key:
            raise HTTPException(status_code=404, detail="No audio file for this job")
        if not s3_service.object_exists(audio_key):
            raise HTTPException(status_code=404, detail="Audio file not found in storage")
        try:
            data, content_type = s3_service.get_object_bytes(audio_key)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail="Audio file not found in storage") from exc
        if not content_type or content_type == "application/octet-stream":
            lower = audio_key.lower()
            if lower.endswith(".webm"):
                content_type = "audio/webm"
            elif lower.endswith(".mp3"):
                content_type = "audio/mpeg"
            elif lower.endswith(".wav"):
                content_type = "audio/wav"
            elif lower.endswith(".m4a") or lower.endswith(".mp4"):
                content_type = "audio/mp4"
            else:
                content_type = "application/octet-stream"
        return data, content_type

    def delete_job(self, job_id: str, user_id: str) -> DeleteJobResponse:
        job = self._get_job_for_user(job_id, user_id)
        uid = job.get("userId") or user_id
        keys = [
            k
            for k in (
                job.get("audioS3Key"),
                job.get("transcriptS3Key"),
                _raw_source_key(job),
                job.get("momS3Key"),
            )
            if k
        ]
        s3_service.delete_keys(keys)
        s3_service.delete_prefix(f"uploads/{uid}/{job_id}/")
        s3_service.delete_prefix(f"jobs/{uid}/{job_id}/")
        dynamodb_service.delete_job(job_id)
        return DeleteJobResponse(
            jobId=job_id,
            deleted=True,
            message="Audio and related data deleted.",
        )


job_service = JobService()
