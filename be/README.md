# Vhois Demo Backend

FastAPI backend for the Vhois Meeting Intelligence demo. Handles S3 uploads, DynamoDB job metadata, proxy transcription calls, and Bedrock MOM generation.

## Prerequisites

- Python 3.10+
- **AWS** (either access keys in `.env` **or** EC2 IAM role):
  - **S3**: `s3:PutObject`, `s3:GetObject` on `AWS_S3_BUCKET`
  - **DynamoDB**: `PutItem`, `GetItem`, `UpdateItem`, `Scan` on `DYNAMODB_TABLE`
  - **Bedrock**: `bedrock:InvokeModel` on `amazon.nova-micro-v1:0` in `ap-south-1`
- DynamoDB table `VhoisDemoJobs` with partition key `jobId` (String)
- Transcription proxy (`PROXY_BASE_URL` + `PROXY_API_KEY`)

## Setup

```bash
cd /opt/vhois-ai-demo-product/be
cp .env.example .env
# Edit .env with real values
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Run (development)

```bash
cd /opt/vhois-ai-demo-product/be
source .venv/bin/activate
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `AWS_ACCESS_KEY_ID` | Yes* | AWS access key (*omit if using IAM role) |
| `AWS_SECRET_ACCESS_KEY` | Yes* | AWS secret key |
| `AWS_REGION` | Yes | e.g. `ap-south-1` |
| `AWS_S3_BUCKET` | Yes | e.g. `vhois-ai-demo-platform` |
| `DYNAMODB_TABLE` | Yes | Default `VhoisDemoJobs` |
| `PROXY_BASE_URL` | Yes | Proxy base URL (no trailing slash) |
| `PROXY_API_KEY` | Yes | Proxy Bearer token |
| `BEDROCK_REGION` | No | Defaults to `AWS_REGION` |
| `BEDROCK_MODEL_ID` | No | Default `amazon.nova-micro-v1:0` |
| `FRONTEND_ORIGIN` | Yes | Browser origin, e.g. `http://13.234.53.109` |
| `APP_ENV` | No | `demo` adds localhost CORS for Vite |
| `BACKEND_HOST` / `BACKEND_PORT` | No | Uvicorn bind (default `127.0.0.1:8000`) |
| `S3_BUCKET` | No | Legacy alias for `AWS_S3_BUCKET` |

`GET /api/health` returns `ready: true` when required variables are set. Never commit `.env`.

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/jobs/upload-url` | Create presigned upload URL + job record |
| POST | `/api/jobs/{jobId}/start` | Start transcription via proxy |
| GET | `/api/jobs/{jobId}/status` | Poll job status (polls proxy when processing) |
| GET | `/api/jobs/{jobId}/transcript` | Get enriched transcript |
| PATCH | `/api/jobs/{jobId}/speakers` | Update speaker name mapping |
| POST | `/api/jobs/{jobId}/mom/generate` | Generate MOM via Bedrock |
| GET | `/api/jobs/{jobId}/mom` | Get saved MOM |
| GET | `/api/jobs` | List all jobs |
| GET | `/api/jobs/{jobId}/raw` | Raw proxy response or transcript JSON |

## Manual test commands

Replace `<EC2_IP>` and `<jobId>` with actual values.

```bash
# Health
curl http://<EC2_IP>/api/health

# Create upload URL
curl -X POST http://<EC2_IP>/api/jobs/upload-url \
  -H "Content-Type: application/json" \
  -d '{"fileName":"meeting.mp3","contentType":"audio/mpeg","language":"hi","speakerMode":"auto"}'

# Upload audio (use uploadUrl from previous response)
curl -X PUT "<uploadUrl>" \
  -H "Content-Type: audio/mpeg" \
  --data-binary @meeting.mp3

# Start transcription
curl -X POST http://<EC2_IP>/api/jobs/<jobId>/start

# Poll status
curl http://<EC2_IP>/api/jobs/<jobId>/status

# Get transcript
curl http://<EC2_IP>/api/jobs/<jobId>/transcript

# Update speakers
curl -X PATCH http://<EC2_IP>/api/jobs/<jobId>/speakers \
  -H "Content-Type: application/json" \
  -d '{"speakerMap":{"SPEAKER_00":"Alice","SPEAKER_01":"Bob"}}'

# Generate MOM
curl -X POST http://<EC2_IP>/api/jobs/<jobId>/mom/generate \
  -H "Content-Type: application/json" \
  -d '{"includeSummary":true,"includeActionItems":true,"includeDecisions":true,"includeRisks":true,"includeSpeakerInsights":true}'

# Get MOM
curl http://<EC2_IP>/api/jobs/<jobId>/mom

# List jobs
curl http://<EC2_IP>/api/jobs

# Raw JSON
curl http://<EC2_IP>/api/jobs/<jobId>/raw
```

## Job statuses

- `UPLOAD_URL_CREATED` — presigned URL issued, awaiting upload + start
- `PROCESSING_TRANSCRIPTION` — proxy job running
- `TRANSCRIPT_READY` — transcript saved to S3
- `MOM_READY` — MOM generated and saved
- `FAILED` — error recorded in `errorMessage`
