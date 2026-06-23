import json

data = {
  "data": {
    "bot": {
      "id": "9c170c26-64fb-4928-bd10-f3a54f74a525"
    }
  },
  "event": "recording.done"
}

bot_id = None
if "bot" in data and isinstance(data["bot"], dict):
    bot_id = data["bot"].get("id")
elif "bot_id" in data:
    bot_id = data["bot_id"]
elif "data" in data and isinstance(data["data"], dict) and "bot" in data["data"]:
    bot_id = data["data"]["bot"].get("id")

print("Extracted bot_id:", bot_id)
