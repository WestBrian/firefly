#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

npm ci
npx convex init
node scripts/setup-convex-env.mts
npx convex dev --once
