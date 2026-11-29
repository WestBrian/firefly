#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

npm ci
./scripts/setup-convex-env.sh
# `convex run` can auto-start a local backend for one call, but `convex import`
# (used by seed:test-user for authEmail) cannot. --start keeps the backend up
# for the seed child after the push, then exits.
npx convex dev --once --start 'node scripts/seed-test-user.mts'
