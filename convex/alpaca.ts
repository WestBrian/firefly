import { Alpaca } from "@alpacahq/alpaca-trade-api/rest";
import { env } from "./_generated/server";

export function getAlpacaData() {
  if (!env.ALPACA_KEY || !env.ALPACA_SECRET) return null;

  const client = new Alpaca({
    keyId: env.ALPACA_KEY,
    secret: env.ALPACA_SECRET,
    paper: true,
    timeoutMs: 15_000,
  });

  return {
    assets: client.trading.assets,
    marketData: client.marketData,
  };
}
