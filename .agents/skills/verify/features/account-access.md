# Account access

Users can sign in by email and password or with a passkey. The browser routes signed-out users to the sign-in page when they open the dashboard.

## Sub-features

- Register and verify an email address, then sign in and sign out.
- Register and reuse a passkey.
- Enforce dashboard access and recover the same account data across sessions.

## How to get to it (user POV)

- From `/`, choose `Create account`, submit the form, then open the email verification link at `/validate-email`.
- From `/`, fill `Email address` and `Password`, then choose `Sign in`.
- From `/`, choose `Continue with passkey`, enter a username, then confirm the passkey prompt.
- Open `/dashboard` directly or choose `Sign out` from the dashboard.

## Driving it with Playwright

Start with the isolated harness and a fresh browser context.

- Run `firefly_verify auth.spec.ts -g 'email verification enables'`. Creating the account displays `Check your inbox`. Opening the matching email link reaches `/dashboard`. After sign-out, an incorrect password displays the credentials error and the verified password restores access.
- Run `firefly_verify auth.spec.ts -g 'passkey registration and sign-in'`. An anonymous dashboard visit reaches `/`. The username flow registers a passkey, saves a portfolio, and shows the same portfolio after reload and signing back in. Signing out protects `/dashboard` again.

## Gotchas

- The test outbox must contain a link for the specific account on the current origin. A missing link fails the journey.
- The passkey journey uses Playwright's virtual credential store in Chromium. Keep the original context for the returning passkey.
