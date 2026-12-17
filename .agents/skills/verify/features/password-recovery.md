# Password recovery

A verified email user can request a reset link and set a replacement password from the requesting browser.

## Sub-features

- Request a reset link and see the inbox notice.
- Reject the link in a different browser context.
- Accept the new password for future sign-ins.

## How to get to it (user POV)

- From `/`, choose `Forgot password?`, enter the account email in `Request a password reset`, then choose `Send reset link`.
- Open the emailed link at `/reset-password` in the requesting browser.

## Driving it with Playwright

Use the verified email account created by the test. Keep the requesting context open.

- Run `firefly_verify auth.spec.ts -g 'password reset requires the requesting browser'`. Check the inbox notice and matching outbox message. A second context displays `Open the link in the browser where you requested it.` and has no reset button.
- In the original context the same link opens `Reset password`. Submitting the new password reaches the dashboard. After signing out, the old password fails and the replacement restores dashboard access.

## Gotchas

- Use the separate context for the rejection check. A new tab in the original context shares browser state.
- A missing test outbox message or a link with the wrong origin already fails the journey.
