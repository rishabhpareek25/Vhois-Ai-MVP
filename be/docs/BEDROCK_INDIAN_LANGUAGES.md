# English + Indian languages (MOM on Bedrock)

Your UI already sends language codes (`hi`, `ta`, `te`, `bn`, …) to the **transcription proxy**.  
**Bedrock** is only used for **Minutes of Meeting (MOM)** from that transcript text.

## Recommended Bedrock models (when account access works)

| Model | Model ID | Indian languages | Cost |
|-------|----------|------------------|------|
| **Amazon Nova Lite** (default) | `amazon.nova-lite-v1:0` | 200+ languages; **Hindi** in AWS “optimized” set; Tamil, Telugu, Bengali, Marathi, etc. supported | Low |
| **Amazon Nova Pro** | `amazon.nova-pro-v1:0` | Same family, better quality | Medium |
| **Claude 3.5 Haiku** | `anthropic.claude-3-5-haiku-20241022-v1:0` | Strong on Hindi, Tamil, Telugu, Malayalam, Marathi, Kannada (AWS samples) | Low–medium |
| **Claude 3 Haiku** | `anthropic.claude-3-haiku-20240307-v1:0` | Good multilingual fallback | Low |
| **Mistral 7B** | `mistral.mistral-7b-instruct-v0:2` | Weaker for Indic; not recommended for this use case | Low |

**Not recommended for Indic MOM:** Mistral-only setup.

## `.env` (us-east-1)

```env
BEDROCK_REGION=us-east-1
BEDROCK_MODEL_ID=amazon.nova-lite-v1:0
BEDROCK_AUTO_SELECT=true
```

Optional fallbacks (comma-separated):

```env
BEDROCK_FALLBACK_MODEL_IDS=anthropic.claude-3-5-haiku-20241022-v1:0,amazon.nova-pro-v1:0
```

Anthropic models may require a **use case form** in the Bedrock console the first time.

## Transcription vs MOM

| Step | Service | Language |
|------|---------|----------|
| Audio → text | Your **proxy** (`PROXY_BASE_URL`) | User picks language in UI (`fe/src/constants.ts`) |
| Text → MOM JSON | **Bedrock** | Same language as transcript (prompt in `bedrock_service.py`) |

Pick the correct **Language** in the demo UI before upload/record for best Hindi/Tamil/etc. transcripts.

## Account still blocked?

`Operation not allowed` affects **all** models until AWS enables Bedrock on account `164607046276`.  
Model choice matters **after** Support / verification is resolved.
