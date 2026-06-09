#!/usr/bin/env bash
# Production install: build FE, nginx, systemd backend, optional HTTPS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN="${VHOIS_DOMAIN:-dashboard.vhoisai.in}"
PUBLIC_IP="${VHOIS_PUBLIC_IP:-13.234.53.109}"
WEB_ROOT="/var/www/vhois-demo"
ENV_FILE="$ROOT/be/.env"

echo "==> Vhois production deploy (domain: $DOMAIN)"

# --- Frontend build ---
echo "==> Building frontend..."
cd "$ROOT/fe"
npm ci --silent 2>/dev/null || npm install --silent
npm run build

echo "==> Publishing static files to $WEB_ROOT..."
sudo mkdir -p "$WEB_ROOT"
sudo rsync -a --delete "$ROOT/fe/dist/" "$WEB_ROOT/"
sudo chown -R www-data:www-data "$WEB_ROOT"

# --- Backend env ---
echo "==> Updating FRONTEND_ORIGIN in $ENV_FILE..."
if grep -q '^FRONTEND_ORIGIN=' "$ENV_FILE"; then
  sudo sed -i "s|^FRONTEND_ORIGIN=.*|FRONTEND_ORIGIN=https://$DOMAIN,http://$DOMAIN,http://$PUBLIC_IP|" "$ENV_FILE"
else
  echo "FRONTEND_ORIGIN=https://$DOMAIN,http://$DOMAIN,http://$PUBLIC_IP" | sudo tee -a "$ENV_FILE" >/dev/null
fi

# --- nginx ---
if ! command -v nginx >/dev/null 2>&1; then
  echo "==> Installing nginx..."
  sudo apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nginx
fi

echo "==> Configuring nginx..."
sudo cp "$ROOT/deploy/nginx-vhois-demo.conf" /etc/nginx/sites-available/vhois-demo
sudo ln -sf /etc/nginx/sites-available/vhois-demo /etc/nginx/sites-enabled/vhois-demo
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl restart nginx

# --- Backend systemd ---
echo "==> Installing backend systemd service..."
sudo cp "$ROOT/deploy/vhois-demo-backend.service" /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable vhois-demo-backend
sudo systemctl restart vhois-demo-backend

# --- Optional HTTPS ---
if command -v certbot >/dev/null 2>&1 || sudo apt-get install -y -qq certbot python3-certbot-nginx 2>/dev/null; then
  echo "==> Attempting Let's Encrypt certificate for $DOMAIN..."
  if sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect 2>/dev/null; then
    echo "==> HTTPS enabled — applying clean SSL nginx config..."
    sudo cp "$ROOT/deploy/nginx-vhois-demo-ssl.conf" /etc/nginx/sites-available/vhois-demo
    sudo ln -sf /etc/nginx/sites-available/vhois-demo /etc/nginx/sites-enabled/vhois-demo
    sudo nginx -t && sudo systemctl reload nginx
    sudo systemctl restart vhois-demo-backend
  else
    echo "==> Certbot skipped or failed (HTTP still works). Run manually when ready:"
    echo "    sudo certbot --nginx -d $DOMAIN"
  fi
fi

echo ""
echo "==> Deploy complete"
echo "    Site:  https://$DOMAIN"
echo "    API:   https://$DOMAIN/api/health"
echo "    Logs:  journalctl -u vhois-demo-backend -f"
echo "    Redeploy FE: cd $ROOT/fe && npm run build && sudo rsync -a --delete dist/ $WEB_ROOT/"

# Health check
sleep 2
curl -sf "https://$DOMAIN/api/health" | head -c 200 || curl -sf "http://127.0.0.1:8000/api/health" | head -c 200 || echo "(health check pending — verify backend logs)"
echo ""
