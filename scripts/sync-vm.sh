#!/usr/bin/env bash
# ==============================================================================
# One-command GitHub -> VM sync script (works on ANY Linux VM)
# Backs up SQLite WAL safely, pulls latest main from GitHub, rebuilds container.
# ==============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/sihan-portfolio}"
cd "$APP_DIR"

mkdir -p backups
if [ -f data/folio.sqlite ]; then
  STAMP="$(date +%Y%m%d-%H%M%S)"
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 data/folio.sqlite ".backup 'backups/folio-${STAMP}.sqlite'"
  else
    cp data/folio.sqlite "backups/folio-${STAMP}.sqlite"
  fi
  # Keep last 14 backups
  ls -1t backups/folio-*.sqlite 2>/dev/null | tail -n +15 | xargs -r rm -f
  echo "==> Backed up SQLite to backups/folio-${STAMP}.sqlite"
fi

echo "==> Pulling latest code from GitHub..."
git pull --ff-only origin main

echo "==> Rebuilding & restarting containers..."
sudo docker compose up -d --build

echo "==> Health check:"
sleep 2
curl -fsS http://127.0.0.1/api/health && echo ""
