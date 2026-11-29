#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

required=(SITE_URL RESEND_KEY SENDER_EMAIL SENDER_NAME)
optional=(PASSKEY_RP_ID PASSKEY_ORIGIN)

for name in "${required[@]}"; do
  if [ -z "${!name:-}" ]; then
    echo "Missing ${name}." >&2
    exit 1
  fi
done

# `convex env set` needs a deployment. The first push fails until these exist.
if ! npx convex env list --names-only >/dev/null 2>&1; then
  npx convex dev --once || true
fi

set_from_env() {
  local name="$1"
  printf '%s' "${!name}" | npx convex env set "$name"
}

for name in "${required[@]}"; do
  set_from_env "$name"
done

for name in "${optional[@]}"; do
  if [ -n "${!name:-}" ]; then
    set_from_env "$name"
  fi
done
