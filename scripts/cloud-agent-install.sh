#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

npm ci
./scripts/setup-convex-env.sh
npx convex dev --once --start 'node scripts/seed-test-user.mts'
