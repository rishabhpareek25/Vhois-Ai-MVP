import asyncio
from app.services.transcription_client import transcription_client

async def test():
    payload = {
        "url": "https://example.com/audio.mp4",
        "language": "en",
        "task": "transcribe"
    }
    try:
        resp = await transcription_client.start_job(payload)
        print("Response:", resp)
        print("Type:", type(resp))
        
        job_id = resp.get("job_id")
        print("Job ID:", job_id)
    except Exception as e:
        print("Exception:", e)

asyncio.run(test())
