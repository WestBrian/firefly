#!/usr/bin/env bash
<<<<<<< HEAD
# Cloud Agent `start` entrypoint: bring up Convex + Next, and seed the agent test user once the backend answers.
set -euo pipefail

seed_when_ready() {
  local attempt
  for attempt in $(seq 1 180); do
    if npm run seed:test-user; then
      return 0
    fi
    sleep 1
  done
  echo "cloud-agent-start: seed:test-user did not succeed within 180s" >&2
  return 1
}

# Retry in the background so a slow first Convex push does not block the stack.
# `exec` replaces this shell; the seed job keeps running under init.
seed_when_ready &
=======
set -euo pipefail

cd "$(dirname "$0")/.."
>>>>>>> origin/main

exec npm run dev
