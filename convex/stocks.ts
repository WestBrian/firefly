import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { starterStocks } from "../src/features/stock-search/constants";
import { findStarterStock } from "../src/features/stock-search/lib/find-starter-stock";
import type { Stock } from "../src/features/stock-search/types";
import { query } from "./_generated/server";
import { stockFields } from "./schema";
import { getCatalog } from "./stockSync";

const RESULT_LIMIT = 12;
const COMPANY_SLOTS = 3;
const TEXT_CANDIDATE_LIMIT = RESULT_LIMIT * 3;
const utf8 = new TextEncoder();

function searchWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function matchesName(name: string, terms: string[]) {
  const words = searchWords(name);
  // Convex can match any query word. Require every word and allow a partial final word.
  return terms.every((term, index) =>
    index === terms.length - 1
      ? words.some((word) => word.startsWith(term))
      : words.includes(term),
  );
}

function uniqueBySymbol(stocks: Stock[]) {
  return [...new Map(stocks.map((stock) => [stock.symbol, stock])).values()];
}

export const search = query({
  args: { term: v.string() },
  returns: v.object({
    status: v.union(
      v.literal("ready"),
      v.literal("loading"),
      v.literal("unavailable"),
    ),
    stocks: v.array(stockFields),
  }),
  handler: async (ctx, args) => {
    if (!(await getAuthUserId(ctx))) {
      return { status: "unavailable" as const, stocks: [] };
    }

    const { version, status } = await getCatalog(ctx);
    const term = args.term.trim();
    if (!term || term.length > 96) return { status, stocks: [] };

    const terms = searchWords(term);
    const symbol = term.toUpperCase();
    const tickerPrefix = /^[A-Z0-9][A-Z0-9./-]*$/.test(symbol);
    const canSearchNames =
      terms.length > 0 &&
      terms.length <= 16 &&
      terms.every((word) => utf8.encode(word).length <= 32);

    const [tickerRows, companyRows] = await Promise.all([
      version !== null && tickerPrefix
        ? ctx.db
            .query("stocks")
            .withIndex("by_version_and_symbol", (q) =>
              q
                .eq("version", version)
                .gte("symbol", symbol)
                .lt("symbol", symbol + "\uffff"),
            )
            .take(RESULT_LIMIT)
        : [],
      version !== null && canSearchNames
        ? ctx.db
            .query("stocks")
            .withSearchIndex("search_stocks", (q) =>
              q.search("searchText", terms.join(" ")).eq("version", version),
            )
            .take(TEXT_CANDIDATE_LIMIT)
        : [],
    ]);

    const tickerMatches = uniqueBySymbol([
      ...tickerRows,
      ...starterStocks.filter(
        (stock) => tickerPrefix && stock.symbol.startsWith(symbol),
      ),
    ]).sort((a, b) => (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0));
    const tickerSymbols = new Set(tickerMatches.map((stock) => stock.symbol));
    const companyMatches = uniqueBySymbol([
      ...starterStocks.filter(
        (stock) => canSearchNames && matchesName(stock.name, terms),
      ),
      ...companyRows.filter((stock) => matchesName(stock.searchText, terms)),
    ]).filter((stock) => !tickerSymbols.has(stock.symbol));

    const tickerLimit =
      RESULT_LIMIT - Math.min(COMPANY_SLOTS, companyMatches.length);
    return {
      status,
      stocks: [...tickerMatches.slice(0, tickerLimit), ...companyMatches]
        .slice(0, RESULT_LIMIT)
        .map(
          ({ symbol, name }) => findStarterStock(symbol) ?? { symbol, name },
        ),
    };
  },
});
