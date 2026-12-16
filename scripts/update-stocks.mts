import { writeFile } from "node:fs/promises";
import { z } from "zod";

const source =
  "https://raw.githubusercontent.com/TylerJForstrom/Stock-Data/main/data/symbols/current/sec_company_tickers_exchange.jsonl";
const row = z.object({
  ticker: z.string().trim().min(1),
  title: z.string().trim().min(1),
});

const response = await fetch(source);
if (!response.ok)
  throw new Error(`SEC ticker download failed (HTTP ${response.status}).`);

const stocks = new Map<string, string>();
for (const line of (await response.text()).trim().split("\n")) {
  const { ticker, title } = row.parse(JSON.parse(line));
  const symbol = ticker.replace(/-([A-Z])$/, ".$1");
  if (stocks.has(symbol)) throw new Error(`Duplicate stock symbol: ${symbol}`);
  stocks.set(symbol, title);
}

const sorted = Object.fromEntries(
  [...stocks].sort(([a], [b]) => (a < b ? -1 : 1)),
);
await writeFile(
  new URL("../fixtures/stocks.json", import.meta.url),
  JSON.stringify(sorted, null, 2) + "\n",
);
console.log(`Updated the local fixture with ${stocks.size} SEC tickers.`);
