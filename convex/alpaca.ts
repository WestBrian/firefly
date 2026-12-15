import { Alpaca } from "@alpacahq/alpaca-trade-api/rest";
import { env } from "./_generated/server";

export function getAlpaca() {
  if (!env.ALPACA_KEY || !env.ALPACA_SECRET) return null;

  return new Alpaca({
    keyId: env.ALPACA_KEY,
    secret: env.ALPACA_SECRET,
    paper: true,
    timeoutMs: 15000,
  });
}
