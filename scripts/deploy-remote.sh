#!/usr/bin/env bash
# ==============================================================================
# Local -> GitHub -> Any Linux VM one-command sync script
# Usage: ./scripts/deploy-remote.sh <user@vm-ip-or-host> [ssh-key-path]
# Example: ./scripts/deploy-remote.sh ubuntu@34.123.45.67 ~/.ssh/id_ed25519
# ==============================================================================
set -euo pipefail

TARGET="${1:-}"
SSH_KEY="${2:-}"

if [ -z "$TARGET" ]; then
  echo "Usage: ./scripts/deploy-remote.sh <user@vm-ip-or-host> [ssh-key-path]"
  exit 1
fi

echo "==> [1/2] Pushing latest commits to GitHub (origin main)..."
git push origin main

echo "==> [2/2] Triggering remote sync & Docker rebuild on $TARGET..."
if [ -n "$SSH_KEY" ]; then
  ssh -i "$SSH_KEY" "$TARGET" "bash ~/sihan-portfolio/scripts/sync-vm.sh"
else
  ssh "$TARGET" "bash ~/sihan-portfolio/scripts/sync-vm.sh"
fi

echo "==> Sync complete!"
