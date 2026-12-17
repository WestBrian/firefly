# Firefly verification map

Launch and select journeys using [the verification skill](../SKILL.md). Each invocation starts an empty local deployment and imports seeded stock fixtures. Existing Playwright fixtures create a fresh verified email account when a journey requires one.

- [Account access](account-access.md) covers email registration and sign-in, passkeys, and dashboard access.
- [Password recovery](password-recovery.md) covers email delivery to the test outbox, browser binding, and password replacement.
- [First portfolio](first-portfolio.md) covers stock requirements, default and custom naming, and persistence.
- [Stock search and selection](stock-search.md) covers searches, pagination, and keyboard selection in the onboarding form.

Keep each entry point's Playwright trace and result. If a fixture precondition fails, report the exact journey and missing state.
