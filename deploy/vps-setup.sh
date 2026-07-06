#!/bin/bash
# FitFind VPS — one-time server setup (Ubuntu 22.04+)
# Run as root: bash deploy/vps-setup.sh
set -euo pipefail

echo "=== FitFind VPS Setup ==="

apt-get update
apt-get install -y curl git nginx postgresql postgresql-contrib ufw

# Node.js 20
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

npm install -g pm2

# PostgreSQL
DB_PASS="${FITFIND_DB_PASSWORD:-$(openssl rand -base64 24)}"
sudo -u postgres psql -tc "SELECT 1 FROM pg_roles WHERE rolname='fitfind'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE USER fitfind WITH PASSWORD '${DB_PASS}';"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='fitfind'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE DATABASE fitfind OWNER fitfind;"

echo ""
echo "PostgreSQL password for user 'fitfind': ${DB_PASS}"
echo "Save this in backend/.env as DATABASE_URL=postgresql://fitfind:${DB_PASS}@localhost:5432/fitfind"
echo ""

mkdir -p /opt/fitfind
mkdir -p /opt/fitfind/backend/logs

# Nginx
cp deploy/nginx-fitfind.conf /etc/nginx/sites-available/fitfind
ln -sf /etc/nginx/sites-available/fitfind /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Firewall — port 80 for nginx, 4000 optional (close after nginx works)
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 4001/tcp
ufw --force enable

echo ""
echo "=== VPS base setup complete ==="
echo ""
echo "Next steps:"
echo "  1. git clone <repo> /opt/fitfind"
echo "  2. cd /opt/fitfind/backend && cp .env.example .env && nano .env"
echo "  3. bash deploy/vps-deploy.sh"
echo "  4. Test: curl http://103.179.45.111/health"
