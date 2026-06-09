# Vhois Meeting Intelligence Demo

Client-facing demo: upload or record meeting audio, transcribe via Vhois transcription API, edit speakers, generate MOM with Amazon Bedrock.

## Structure

| Path | Description |
|------|-------------|
| `be/` | FastAPI backend (S3, DynamoDB, transcription API, Bedrock) |
| `fe/` | React + Vite frontend |
| `deploy/` | Nginx and systemd templates |

## Quick start

### 1. Backend

```bash
cd /opt/vhois-ai-demo-product/be
cp .env.example .env
# Edit .env: AWS keys, AWS_S3_BUCKET, PROXY_*, FRONTEND_ORIGIN

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (dev)

```bash
cd /opt/vhois-ai-demo-product/fe
pnpm install
pnpm dev --host 0.0.0.0
```

### 3. Production (subdomain + auto-start)

**Live:** https://dashboard.vhoisai.in

One-command deploy (builds FE, nginx, systemd, optional HTTPS):

```bash
sudo /opt/vhois-ai-demo-product/deploy/install-production.sh
```

This enables **nginx** and **vhois-demo-backend** on boot. Frontend is static files at `/var/www/vhois-demo`; `/api` is proxied to uvicorn on `127.0.0.1:8000`.

Manual steps (if needed):

```bash
cd /opt/vhois-ai-demo-product/fe && npm run build
sudo rsync -a --delete dist/ /var/www/vhois-demo/

# be/.env — set FRONTEND_ORIGIN to your public URL (comma-separated http + https)
FRONTEND_ORIGIN=https://dashboard.vhoisai.in,http://dashboard.vhoisai.in

sudo cp deploy/nginx-vhois-demo.conf /etc/nginx/sites-available/vhois-demo
sudo ln -sf /etc/nginx/sites-available/vhois-demo /etc/nginx/sites-enabled/
sudo systemctl enable --now nginx vhois-demo-backend
```

**Route53:** A record `dashboard` → EC2 public IP. Open **ports 80 and 443** in the EC2 security group.

## AWS prerequisites

- S3 bucket
- DynamoDB table `VhoisDemoJobs` (partition key `jobId`, String)
- EC2 IAM role: S3, DynamoDB, Bedrock invoke
- Proxy server URL + API key (backend only)

See `be/README.md` and `fe/README.md` for API details and manual curl tests.
