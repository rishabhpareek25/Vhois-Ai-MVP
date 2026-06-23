from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.services.bedrock_service import bedrock_service

router = APIRouter(prefix="/live", tags=["live"])

class CopilotRequest(BaseModel):
    context: str

@router.post("/suggest")
def stream_copilot(request: CopilotRequest):
    if not request.context or not request.context.strip():
        raise HTTPException(status_code=400, detail="Context is empty")
    
    # Return a StreamingResponse generator
    def generator():
        for chunk in bedrock_service.stream_copilot_suggestion(request.context):
            # Format as Server-Sent Events (SSE)
            yield f"data: {chunk}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generator(), media_type="text/event-stream")
