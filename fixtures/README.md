# Local stock catalog

Local Convex deployments seed from `stocks.json` without Alpaca credentials. The snapshot covers the [SEC’s EDGAR company ticker file](https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data) via the [Stock-Data mirror](https://github.com/TylerJForstrom/Stock-Data/tree/main/data/symbols/current). The [SEC permits redistribution](https://www.sec.gov/about/privacy-information). Share classes use dotted symbols such as `BRK.B`.

Coverage differs from Alpaca, especially for funds. Hosted deployments keep using Alpaca and refresh daily at 07:00 UTC. Browser tests supply their own small fixture.

## Refresh the local catalog

Run `npm run update:stocks` to regenerate the checked-in file from the SEC mirror. Existing catalogs are preserved on startup. To load an updated snapshot while local Convex is running, use the following command.

```sh
npm run seed:stocks -- '{"refresh":true}' --deployment local
```
