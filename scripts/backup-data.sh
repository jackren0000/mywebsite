#!/usr/bin/env bash
# ==============================================================================
# Portable Migration Backup Script
# Packs SQLite database + .env into a single tarball to relocate to ANY new VM
# (GCP, AWS EC2, DigitalOcean, Hetzner, home server, etc.).
# ==============================================================================
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/sihan-portfolio}"
cd "$APP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="backups/migration-${STAMP}.tar.gz"
TMP_DB="backups/.snapshot-${STAMP}.sqlite"

mkdir -p backups
if [ -f data/folio.sqlite ]; then
  if command -v sqlite3 >/dev/null 2>&1; then
    sqlite3 data/folio.sqlite ".backup '${TMP_DB}'"
  else
    cp data/folio.sqlite "${TMP_DB}"
  fi
fi

tar -czf "$OUT" -C "$APP_DIR" \
  $( [ -f .env ] && echo ".env" ) \
  $( [ -f "$TMP_DB" ] && echo "$TMP_DB" )

rm -f "$TMP_DB"
echo "==> Portable migration bundle created: $APP_DIR/$OUT"
echo "    Copy to new VM via scp, extract, rename snapshot to data/folio.sqlite, then run scripts/bootstrap-vm.sh"
