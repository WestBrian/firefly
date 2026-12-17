# Stock search and selection

The first-portfolio picker lets users find stocks and carry their selections across searches.

## Sub-features

- Find stocks by ticker or company-name prefix and clear a query to restore suggestions.
- Show searching and empty states without moving the results area.
- Select with pointer or keyboard and keep selections when the query changes.
- Load more by scrolling or activating the keyboard control.
- Remove selected stocks from the narrow-screen overflow menu.

## How to get to it (user POV)

- With a new signed-in account, open `/dashboard` and find the `Choose stocks` searchbox under `Create your first portfolio`.
- Browse the `Stock search results` list or press ArrowDown from the searchbox and Space on a stock. Use `Load more stocks` or scroll the list for more matches.
- Use the `Selected stocks` list to remove a stock. On a narrow screen open the button named `+N more selected stocks` for hidden choices.

## Driving it with Playwright

Use the fresh onboarding account and the seeded stock catalog.

- Run `firefly_verify stock-search.spec.ts` for all picker journeys or use `-g` with a unique phrase below.
- `search finds a company` checks `nvda` and `NVIDIA Corporation`, a non-prefix miss, whitespace, class-share tickers, and a match outside the initial suggestions. `an empty search` checks the empty status and restored suggestions after clearing.
- `a stock selected from the keyboard` selects AMD with ArrowDown and Space. It stays selected after searches for MSFT and a missing symbol and after clearing the query.
- `scrolling the results` and `the load more stocks control` drive both pagination paths using `test company`. In each case a new stock can be selected.
- `search tells you it is searching` checks the loading status and stable result height. `on a narrow screen` removes WMT from the overflow menu and checks focus return and the cleared checkbox.

## Gotchas

- Search is debounced. Wait for the matching checkbox or empty status.
- Pagination requires the generated `Test company` rows. Overflow requires the twelve seeded suggestions. Report missing results as fixture failures.
- Selections are draft state here. The first-portfolio journey proves they persist after save.
