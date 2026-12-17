# First portfolio

A new account can choose stocks and create its first portfolio. The dashboard then shows the saved portfolio and tracked stocks.

## Sub-features

- Keep onboarding controls in place as data loads.
- Require at least one stock and trim a custom portfolio name.
- Save the displayed default name when the field is blank.
- Save stocks selected across different searches.

## How to get to it (user POV)

- Register or sign in with an account that has no portfolio, then open `/dashboard` at `Create your first portfolio`.
- Use `Portfolio name (optional)`, `Choose stocks`, and `Create portfolio`. Use `Remove AAPL` and similar controls in `Selected stocks` to change selections.

## Driving it with Playwright

Start with a fresh verified account with no portfolio and a seeded local stock catalog.

- Run `firefly_verify portfolio-onboarding.spec.ts` for all onboarding coverage or filter with `-g` using the titles below.
- `the onboarding form stays in place when loading finishes` holds portfolio loading before reload at mobile width and checks that the controls keep their positions when loading completes.
- `a portfolio requires a stock and saves its trimmed custom name` checks the disabled create button with no stocks, including after removing both selections. Saving with MSFT shows `Long-term portfolio` and exactly one tracked stock. Reload and a fresh sign-in show the same result.
- `a blank name saves the shown default portfolio name` chooses AAPL and saves `My First Portfolio`. Reload confirms the name and stock.
- `stocks selected across searches are saved in the first portfolio` searches for AMD and BRK.B, selects both, and saves `Research watchlist`. Reload confirms both rows.

## Gotchas

- The form is reachable only before the account has a portfolio. Get a fresh account for a second creation journey.
- Missing AAPL, MSFT, AMD, or BRK.B indicates a missing or incomplete catalog fixture. The journey should fail at the missing result.
