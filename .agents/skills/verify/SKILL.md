---
name: verify
description: Verify Firefly's browser journeys for account access, portfolio onboarding, and stock search against an isolated local Next.js and Convex stack using Playwright.
---

# Verify Firefly

Firefly's primary user surface is the browser. Start with the [feature map](features/README.md). It identifies the user entry points, Playwright journeys, and assertions. The Convex integration suite can provide supporting data checks.

## Launch

Run from the repository root. Use a current Node 24 release. Install missing dependencies with `npm ci` and the matching browser with `npx playwright install chromium`. First-time setup can download Chromium and the Convex backend. Next.js may need network access to compile the Google fonts in the app layout. The runner needs permission to bind loopback ports.

Load this Bash function in the same shell as the feature commands. Each call creates a fresh evidence directory under the ignored `test-results/firefly-verify/` and exits with the runner's status.

```bash
firefly_verify() (
  set -o pipefail
  mkdir -p test-results/firefly-verify || exit
  evidence=$(mktemp -d "$PWD/test-results/firefly-verify/run.XXXXXX") || exit
  printf 'Evidence directory %s\n' "$evidence"
  npm run test:e2e -- --config .agents/skills/verify/playwright.config.ts \
    --project=e2e --workers=1 --trace=on --output "$evidence/playwright" \
    "$@" 2>&1 | tee "$evidence/run.log"
)
```

`scripts/test-e2e.mts` copies the current source into a unique `.e2e/firefly-auth-*` directory, initializes an empty anonymous local Convex deployment, installs its schema and auth components, sets test email configuration, and syncs the fixture stock catalog. Playwright starts Next.js on a free loopback port from that copy. Wait for `Firefly doctor passed`. The doctor runs after seed and browser startup, before the feature tests.

Each run gets a fresh app copy, database, and browser context. Convex chooses available local ports, and Playwright refuses to reuse an existing Next.js listener. If a port collision occurs between allocation and startup, let the failed run clean up and retry. The harness provides its own users and credentials. Keep runs on the anonymous local deployment.

## Doctor

Use the verification config whenever anything looks off. Its read-only startup probe verifies the deployed Convex auth query, opens `/dashboard` in fresh Chromium, and requires the redirect to Firefly's usable sign-in page. The runner checks the anonymous deployment name and loopback Convex URLs, and Playwright starts the Next.js listener from the current source copy with listener reuse disabled. Diagnose any failure from `run.log` before interpreting feature results. Account creation and authenticated access are checked by the feature journeys.

## Drive

Run the commands from the matching feature file. For a single proof of portfolio persistence:

```bash
firefly_verify portfolio-onboarding.spec.ts -g 'saves its trimmed custom name'
```

Use the existing `tests/e2e/fixtures` for additional journeys. Drive the page through accessible names, form submissions, and user navigation. Wait on visible state or URL assertions. Run all listed entry points when claiming feature-wide coverage.

## Evidence

Keep `run.log` and the Playwright `trace.zip` files under the printed evidence directory. Open a trace with `npx playwright show-trace /absolute/path/to/trace.zip`. Use the action timeline, screenshots, and DOM snapshots to capture what the user did and what changed. For data written by a journey, verify the persisted value through a reload or a new authenticated session. For email, observe a matching message and link in the fixture outbox. Integration queries can supplement the browser proof.

The runner substitutes a local outbox for Resend and fixture assets for Alpaca at their production boundaries. The trace and log prove the local user journey. Live email delivery, live catalog access, and physical authenticators require their own checks. Traces can contain disposable credentials and one-time links from the test run.

## Cleanup

Let the command exit normally or interrupt it once with Ctrl-C and wait for it to exit. The scoped runner shuts down the Convex child and deletes its project copy. Playwright closes Chromium and shuts down its Next.js server. After an interrupted run, check the exact project and listeners reported in `run.log`. If a child remains, confirm its PID belongs to that run before terminating it and remove only that run's scratch project once the children exit. Avoid stopping other runs by process name. Confirm the trace and log still exist after teardown.

## Helpers

Invoke `playwright.config.ts` through `firefly_verify`. It extends the repository configuration and invokes `doctor.ts` as Playwright global setup. The runner supplies both local URLs and the disposable project path.
