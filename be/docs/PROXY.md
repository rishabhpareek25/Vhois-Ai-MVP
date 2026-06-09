# Transcription proxy configuration

## What went wrong (502 on `/start`)

`PROXY_BASE_URL` must be the **transcription proxy** (black-box service), which exposes:

- `POST /v1/pipeline/jobs`
- `GET /v1/pipeline/jobs/{id}`

It must **NOT** be:

- Your Vhois demo backend (`/api/health` → `"service": "vhois-demo-backend"`)
- An ngrok tunnel to port **8000** on the same EC2 app

### Proof (from this server)

```bash
curl -s https://plunging-backing-margarita.ngrok-free.dev/api/health
# {"status":"ok","service":"vhois-demo-backend",...}  ← wrong target

curl -s -X POST https://plunging-backing-margarita.ngrok-free.dev/v1/pipeline/jobs ...
# {"detail":"Not Found"}  ← 404 because demo API has no /v1/pipeline/jobs
```

## Correct setup

1. Run the **real transcription proxy** somewhere (another host/port).
2. Expose it with ngrok (or a public URL), e.g. `https://your-transcription-proxy.ngrok-free.dev`
3. In `be/.env`:

```env
PROXY_BASE_URL=https://your-transcription-proxy.ngrok-free.dev
PROXY_API_KEY=<proxy-issued-api-key>
```

4. Restart uvicorn.

## Test proxy with curl

Replace URL and key:

```bash
export PROXY_BASE_URL=https://YOUR-REAL-PROXY-HOST
export PROXY_API_KEY=your-proxy-key

# Should NOT return vhois-demo-backend
curl -s "$PROXY_BASE_URL/api/health" || true

# Should return job_id (or 4xx with clear proxy error), NOT 404 Not Found
curl -s -X POST "$PROXY_BASE_URL/v1/pipeline/jobs" \
  -H "Authorization: Bearer $PROXY_API_KEY" \
  -H "Content-Type: application/json" \
  -H "ngrok-skip-browser-warning: true" \
  -d '{"url":"https://example.com/sample.mp3","language":"en"}'
```

Success looks like:

```json
{
  "job_id": "...",
  "status": "queued",
  "poll_url": "/v1/pipeline/jobs/...",
  "recommended_poll_interval_sec": 15
}
```

## ngrok on EC2

- **Port 8000 ngrok** → demo backend (for frontend `/api` if needed) — **not** `PROXY_BASE_URL`
- **Port X ngrok** → transcription proxy process — **this** is `PROXY_BASE_URL`
