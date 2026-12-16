import { Alpaca } from "@alpacahq/alpaca-trade-api/rest";
import type { Stock } from "../src/features/stock-search/types";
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

export async function fetchActiveEquities() {
  const alpaca = getAlpacaData();
  if (!alpaca) return [];

  const assets = await alpaca.assets
    .getV2Assets({ status: "active", assetClass: "us_equity" })
    .catch(() => {
      console.warn("Could not fetch the Alpaca stock catalog.");
      return [];
    });
  const stocks = new Map<string, Stock>();
  for (const asset of assets) {
    if (
      asset?._class !== "us_equity" ||
      asset.status !== "active" ||
      typeof asset.symbol !== "string" ||
      typeof asset.name !== "string"
    ) {
      continue;
    }
    const symbol = asset.symbol.trim().toUpperCase();
    const name = asset.name.trim();
    if (symbol && name) stocks.set(symbol, { symbol, name });
  }

  return [...stocks.values()];
}
