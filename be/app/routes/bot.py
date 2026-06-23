import logging
from typing import Any
import httpx
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, BackgroundTasks
from fastapi.responses import HTMLResponse
import os

from app.schemas import BotJoinRequest, BotJoinResponse, speaker_fields_for_job

from app.auth.cognito import AuthUser
from app.auth.deps import get_current_user
from app.services.recall_service import create_bot
from app.services.job_service import generate_job_id, JobService
from app.services.s3_service import s3_service
from app.services.dynamodb_service import dynamodb_service
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/bot", tags=["bot"])

@router.get("/logs")
def get_logs():
    import subprocess
    result = subprocess.run(["journalctl", "-u", "vhois-demo-backend", "-n", "200", "--no-pager"], capture_output=True, text=True)
    return {"logs": result.stdout}
@router.get("/avatar", response_class=HTMLResponse)
def get_bot_avatar():
    file_path = os.path.join(os.path.dirname(__file__), "..", "bot_avatar.html")
    with open(file_path, "r", encoding="utf-8") as f:
        return f.read()

@router.get("/testbot")
def testbot():
    from app.services.recall_service import get_bot
    return get_bot("d3d678cd-adbf-4f9e-9981-0c0cbe404e50")

@router.get("/testtrans")
async def test_trans():
    from app.services.transcription_client import transcription_client
    payload = {
        "url": "https://example.com/audio.mp4",
        "language": "en",
        "task": "transcribe"
    }
    resp = await transcription_client.start_job(payload)
    return {"type": str(type(resp)), "resp": resp}
job_service = JobService()

@router.post("/join", response_model=BotJoinResponse)
def join_meeting(request: BotJoinRequest, user: AuthUser = Depends(get_current_user)):
    from app.services.feature_access_service import require_feature

    try:
        require_feature(user.user_id, "google_meet")
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    job_id = generate_job_id()
    
    try:
        recall_res = create_bot(
            request.meetUrl,
            user.user_id,
            job_id,
            language=request.language,
            speaker_mode=request.speakerMode.value,
            num_speakers=request.numSpeakers,
            min_speakers=request.minSpeakers,
            max_speakers=request.maxSpeakers,
        )
        bot_id = recall_res.get("id")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to connect bot: {exc}")

    # Create job in DynamoDB
    item: dict[str, Any] = {
        "jobId": job_id,
        "userId": user.user_id,
        "status": "WAITING_FOR_BOT",
        "fileName": f"Meet_{request.meetUrl.split('.com/')[-1].split('?')[0].strip('/')}.mp4",
        "contentType": "video/mp4",
        "language": request.language,
        "audioS3Key": None,
        "transcriptionJobId": None,
        "transcriptionStatus": None,
        "transcriptS3Key": None,
        "rawSourceS3Key": None,
        "momS3Key": None,
        "speakerMap": {},
        "errorMessage": None,
        "botId": bot_id,
        "meetUrl": request.meetUrl,
        **speaker_fields_for_job(
            request.speakerMode,
            request.numSpeakers,
            request.minSpeakers,
            request.maxSpeakers,
        ),
    }
    
    dynamodb_service.create_job(item)
    
    return BotJoinResponse(
        jobId=job_id,
        botId=bot_id,
        message="Bot successfully dispatched to meeting."
    )

@router.post("/webhook")
async def recall_webhook(request: Request, background_tasks: BackgroundTasks):
    data = await request.json()
    # DUMP TO FILE for debugging
    import json
    with open("/tmp/webhook_payload.json", "w") as f:
        json.dump(data, f)
        
    background_tasks.add_task(_process_webhook_in_background, data)
    return {"status": "ok"}

async def _process_webhook_in_background(data: dict[str, Any]):
    event = data.get("event")
    
    # Extract bot_id safely handling various Recall.ai webhook payload structures
    bot_id = None
    bot_data = data.get("data", {})
    
    if "bot" in bot_data and isinstance(bot_data["bot"], dict):
        bot_id = bot_data["bot"].get("id")
    elif "bot_id" in bot_data:
        bot_id = bot_data["bot_id"]
    elif "id" in bot_data:
        bot_id = bot_data["id"]
    elif "bot_id" in data:
        bot_id = data["bot_id"]
        
    if event not in ["bot.done", "bot.status_change", "recording.done"]:
        return

    # Check status if it's status_change
    # For bot.done, data.data.code might be "done"
    status_code = bot_data.get("data", {}).get("code") if isinstance(bot_data.get("data"), dict) else bot_data.get("status")
    if event == "bot.status_change" and status_code != "done":
        return

    # Fetch complete bot details from Recall.ai to ensure we have all metadata and video_url
    from app.services.recall_service import get_bot
    try:
        bot_details = get_bot(bot_id)
    except Exception as e:
        logger.error(f"Failed to fetch bot details for bot {bot_id}: {e}")
        # Try to find job_id from payload if possible to mark failed
        job_id = None
        if "bot" in bot_data and isinstance(bot_data["bot"], dict):
            job_id = bot_data["bot"].get("metadata", {}).get("job_id")
        elif "metadata" in bot_data:
            job_id = bot_data.get("metadata", {}).get("job_id")
            
        if job_id: dynamodb_service.update_job(job_id, {"status": "FAILED", "errorMessage": f"Failed to fetch bot: {e}"})
        return

    # Extract metadata from the verified bot details
    metadata = bot_details.get("metadata", {})
    user_id = metadata.get("user_id")
    job_id = metadata.get("job_id")
    
    if not user_id or not job_id:
        logger.error(f"Missing user_id or job_id in bot details for bot {bot_id}. Metadata: {metadata}")
        # Try fallback from payload
        if "bot" in bot_data and isinstance(bot_data["bot"], dict):
            job_id = bot_data["bot"].get("metadata", {}).get("job_id")
        else:
            job_id = bot_data.get("metadata", {}).get("job_id")
            
        if job_id: dynamodb_service.update_job(job_id, {"status": "FAILED", "errorMessage": "Missing user_id/job_id in bot metadata"})
        return

    try:
        video_url = bot_details.get("video_url")
        if not video_url:
            # Try V1 recordings array format safely
            recordings = bot_details.get("recordings") or []
            if recordings and len(recordings) > 0:
                rec = recordings[0] or {}
                media = rec.get("media_shortcuts") or {}
                video_mixed = media.get("video_mixed") or {}
                audio_mixed = media.get("audio_mixed") or {}
                
                v_data = video_mixed.get("data") or {}
                a_data = audio_mixed.get("data") or {}
                
                video_url = v_data.get("download_url") or a_data.get("download_url")
                
        if not video_url:
            # Try alternative locations in the Recall bot payload
            artifacts = bot_details.get("meeting_artifacts") or {}
            video_url = artifacts.get("video_url") or artifacts.get("audio_url")
            
        if not video_url:
            raise Exception("No video_url found in Recall bot details. The meeting might have been too short or the bot was not admitted.")
            
        # 1. Update job status to indicate uploading/processing
        dynamodb_service.update_job(job_id, {"status": "UPLOADING", "progressMessage": "Downloading meeting recording..."})
        
        # 2. Download and upload to S3
        
        async with httpx.AsyncClient() as client:
            # Stream the file to avoid loading huge mp4 into memory
            async with client.stream("GET", video_url) as response:
                response.raise_for_status()
                
                # Upload to S3 directly
                audio_key = f"uploads/{user_id}/{job_id}/input/meeting.mp4"
                
                # We can use boto3 to upload stream.
                # s3_service.bucket is the bucket name
                import boto3
                s3_client = boto3.client("s3", region_name="us-east-1") # or from settings
                
                # Read chunks and upload
                # Actually, a simpler way for an MVP is just to read the whole file if it's not huge,
                # or use boto3 upload_fileobj. 
                # Let's read into memory for the sake of the demo (assuming meetings aren't 5 hours long),
                # OR just use a temporary file.
                import tempfile
                import os
                
                with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as tmp:
                    async for chunk in response.aiter_bytes():
                        tmp.write(chunk)
                    tmp_path = tmp.name
                    
                s3_service.client.upload_file(tmp_path, s3_service.bucket, audio_key, ExtraArgs={"ContentType": "video/mp4"})
                os.unlink(tmp_path)
        
        # Update DynamoDB with the audioS3Key
        dynamodb_service.update_job(job_id, {"audioS3Key": audio_key, "status": "UPLOAD_URL_CREATED"})

        # Enrich job with Recall participant count and verify language/speaker settings
        from app.services.recall_service import fetch_participant_count

        participant_count = await fetch_participant_count(bot_details)
        job_updates: dict[str, Any] = {}
        if participant_count and participant_count > 0:
            job_updates["recallParticipantCount"] = participant_count

        job = dynamodb_service.get_job(job_id) or {}
        if not job.get("language") and metadata.get("language"):
            job_updates["language"] = metadata["language"]

        speaker_mode = job.get("speakerMode") or metadata.get("speaker_mode") or "auto"
        if not job.get("speakerMode") and metadata.get("speaker_mode"):
            job_updates["speakerMode"] = metadata["speaker_mode"]
        if speaker_mode == "exact":
            if job.get("numSpeakers") is None and metadata.get("num_speakers"):
                try:
                    job_updates["numSpeakers"] = int(metadata["num_speakers"])
                except (TypeError, ValueError):
                    pass
        elif speaker_mode == "range":
            if job.get("minSpeakers") is None and metadata.get("min_speakers"):
                try:
                    job_updates["minSpeakers"] = int(metadata["min_speakers"])
                except (TypeError, ValueError):
                    pass
            if job.get("maxSpeakers") is None and metadata.get("max_speakers"):
                try:
                    job_updates["maxSpeakers"] = int(metadata["max_speakers"])
                except (TypeError, ValueError):
                    pass

        if job_updates:
            dynamodb_service.update_job(job_id, job_updates)
            job = dynamodb_service.get_job(job_id) or job

        logger.info(
            "Meet bot job %s ready for transcription: language=%s speakerMode=%s "
            "numSpeakers=%s minSpeakers=%s maxSpeakers=%s recallParticipantCount=%s",
            job_id,
            job.get("language"),
            job.get("speakerMode"),
            job.get("numSpeakers"),
            job.get("minSpeakers"),
            job.get("maxSpeakers"),
            job.get("recallParticipantCount"),
        )
        
        # 4. Trigger actual transcription pipeline
        dynamodb_service.update_job(job_id, {"progressMessage": "Starting transcription..."})
        import asyncio
        from app.services.job_service import JobService
        service = JobService()
        await service.start_job(job_id, user_id)
        
    except Exception as e:
        logger.error(f"Error processing Recall webhook for job {job_id}: {e}")
        dynamodb_service.update_job(job_id, {"status": "FAILED", "errorMessage": "Failed to process meeting recording."})

