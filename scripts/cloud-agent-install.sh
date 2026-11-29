#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

npm ci

# Convex Agent Mode: provision a local backend, seed deployment env from
# Cloud Agent secrets, then push once. The first push can fail until SITE_URL
# (and friends) exist on the deployment — setup-convex-env handles that.
./scripts/setup-convex-env.sh
npx convex dev --once
