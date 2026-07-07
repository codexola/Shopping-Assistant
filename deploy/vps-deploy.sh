#!/bin/bash
# FitFind VPS — deploy / update backend
# Run from project root: bash deploy/vps-deploy.sh
set -euo pipefail

APP_DIR="${FITFIND_DIR:-/opt/fitfind}"
BACKEND_DIR="${APP_DIR}/backend"

echo "=== FitFind Backend Deploy ==="
echo "Directory: ${BACKEND_DIR}"

if [ ! -f "${BACKEND_DIR}/.env" ]; then
  echo "ERROR: ${BACKEND_DIR}/.env not found. Copy .env.example and configure first."
  exit 1
fi

cd "${BACKEND_DIR}"

echo "→ Installing dependencies..."
npm install

echo "→ Building TypeScript..."
npm run build

echo "→ Pruning dev dependencies..."
npm prune --omit=dev

echo "→ Running database migrations..."
npm run db:migrate || echo "WARN: Migration failed — check DATABASE_URL"

echo "→ Seeding database (if empty)..."
npm run db:seed 2>/dev/null || echo "WARN: Seed skipped or failed"

echo "→ Starting PM2..."
mkdir -p logs
pm2 delete fitfind-api 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save

echo ""
echo "=== Deploy complete ==="
pm2 status fitfind-api
echo ""
echo "Health check:"
curl -sf "http://127.0.0.1:4001/health" | head -c 500 || echo "Health check failed"
echo ""
