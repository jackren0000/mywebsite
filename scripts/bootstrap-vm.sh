#!/usr/bin/env bash
# ==============================================================================
# Cloud-Agnostic Linux VM Bootstrap Script (Ubuntu / Debian)
# Works identically on GCP Compute Engine, AWS EC2, DigitalOcean, Hetzner, etc.
# ==============================================================================
set -euo pipefail

REPO_URL="${1:-https://github.com/jackren0000/sihan-terminal-portfolio.git}"
APP_DIR="${APP_DIR:-$HOME/sihan-portfolio}"

echo "==> [1/6] Updating packages & installing prerequisites..."
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl git ufw sqlite3

echo "==> [2/6] Configuring 1GB swap (keeps small 1GB RAM VMs stable)..."
if ! swapon --show | grep -q '/swapfile'; then
  sudo fallocate -l 1G /swapfile || sudo dd if=/dev/zero of=/swapfile bs=1M count=1024
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> [3/6] Installing Docker & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
fi

echo "==> [4/6] Configuring host firewall (SSH 22, HTTP 80, HTTPS 443)..."
sudo ufw allow OpenSSH >/dev/null 2>&1 || true
sudo ufw allow 80/tcp >/dev/null 2>&1 || true
sudo ufw allow 443/tcp >/dev/null 2>&1 || true
sudo ufw --force enable >/dev/null 2>&1 || true

echo "==> [5/6] Preparing repository at $APP_DIR..."
if [ -d "$APP_DIR/.git" ]; then
  if git -C "$APP_DIR" remote get-url origin >/dev/null 2>&1; then
    git -C "$APP_DIR" pull --ff-only origin main
  else
    echo "    Local git repo already present (no origin remote set yet)."
  fi
else
  git clone "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
mkdir -p data backups
# Match node:22-alpine container non-root user (UID/GID 1000) so SQLite WAL is writable
sudo chown -R 1000:1000 data

if [ ! -f .env ]; then
  SECRET="$(openssl rand -hex 32)"
  cat > .env <<EOF
PORT=3000
DB_PATH=/app/data/folio.sqlite
ADMIN_PASSWORD=${ADMIN_PASSWORD:-pressroom76}
SESSION_SECRET=${SECRET}
# Set NODE_ENV=production once HTTPS with a domain (SITE_ADDRESS=yourdomain.com) is active
NODE_ENV=development
SITE_ADDRESS=${SITE_ADDRESS:-:80}
EOF
  chmod 600 .env
  echo "==> Created .env (remember to change ADMIN_PASSWORD if using default!)"
fi

echo "==> [6/6] Starting Docker Compose stack (Node 22 + SQLite + Caddy)..."
sudo docker compose up -d --build
sudo docker compose ps

echo ""
echo "DONE! Verify health with: curl -s http://localhost/api/health"
