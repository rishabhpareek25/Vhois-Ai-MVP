# Vhois Demo Frontend

React + Vite + TypeScript UI for the meeting transcription demo.

## Prerequisites

- Node.js 18+
- [pnpm](https://pnpm.io/) (or use `npm install` / `npm run` instead)

## Development

```bash
cd /opt/vhois-ai-demo-product/fe
pnpm install
pnpm dev --host 0.0.0.0
```

Open `http://<EC2_IP>:5173`. Vite proxies `/api` to `http://127.0.0.1:8000` — start the backend first.

## Production build

```bash
cd /opt/vhois-ai-demo-product/fe
pnpm install
pnpm build
```

Output is in `fe/dist/`. Deploy to `/var/www/vhois-demo` (see `deploy/nginx-vhois-demo.conf`).

## API

The app uses `const API_BASE = "/api"` (relative). Nginx must proxy `/api` to the FastAPI backend on port 8000.

## Features

- Upload audio or record in-browser (MediaRecorder)
- Language and speaker hint selection
- Upload → S3 → start transcription → poll status
- Transcript view with search and copy
- Speaker name editing
- MOM generation and display
- Raw JSON viewer
- Job history list
