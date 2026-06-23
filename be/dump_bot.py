import asyncio
import json
from app.services.recall_service import get_bot

bot_details = get_bot("d3d678cd-adbf-4f9e-9981-0c0cbe404e50")
print(json.dumps(bot_details, indent=2))
