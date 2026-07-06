#!/bin/bash
# Quick deploy FitFind API on VPS port 4001
# Run on VPS: bash deploy/vps-quick-start.sh
set -euo pipefail

APP_DIR="${FITFIND_DIR:-/opt/fitfind}"
BACKEND_DIR="${APP_DIR}/backend"

echo "=== FitFind Quick Start (port 4001) ==="

if [ ! -d "$BACKEND_DIR" ]; then
  echo "Cloning repository..."
  git clone https://github.com/codexola/Shopping-Assistant.git "$APP_DIR"
fi

cd "$BACKEND_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
  echo ""
  echo "IMPORTANT: Edit $BACKEND_DIR/.env with your API keys and DATABASE_URL"
  echo "  nano $BACKEND_DIR/.env"
  echo ""
  echo "Required: DATABASE_URL, OPENAI_API_KEY, ANTHROPIC_API_KEY (optional)"
  echo "Set FRONTEND_URL=https://shopping-assistant-ten.vercel.app"
  echo "Set PORT=4001"
  exit 1
fi

# Ensure port 4001
grep -q "^PORT=4001" .env || sed -i 's/^PORT=.*/PORT=4001/' .env

npm install
npm run build

mkdir -p logs
pm2 delete fitfind-api fitfind-proxy 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save

echo ""
echo "=== FitFind API :4001 + port-80 proxy (for Vercel) ==="
sleep 2
curl -sf http://127.0.0.1:4001/health | head -c 300 || echo "API health failed — pm2 logs fitfind-api"
echo ""
curl -sf http://127.0.0.1/health | head -c 300 || echo "Proxy health failed — pm2 logs fitfind-proxy"
echo ""
