import { getAuthUserId } from "@convex-dev/auth/server";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";
import { findStarterStock } from "../src/features/stock-search/lib/find-starter-stock";
import { query } from "./_generated/server";
import { stockFields } from "./schema";
import { getCatalog } from "./stockSync";

const utf8 = new TextEncoder();
const empty = { page: [], isDone: true, continueCursor: "" };

function searchWords(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export const catalog = query({
  args: {},
  returns: v.union(
    v.literal("ready"),
    v.literal("loading"),
    v.literal("unavailable"),
  ),
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return "unavailable" as const;
    return (await getCatalog(ctx)).status;
  },
});

export const search = query({
  args: {
    term: v.string(),
    source: v.union(v.literal("ticker"), v.literal("company")),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(stockFields),
  handler: async (ctx, { term, source, paginationOpts }) => {
    if (!(await getAuthUserId(ctx))) return empty;
    const { version } = await getCatalog(ctx);
    const text = term.trim();
    if (
      version === null ||
      !text ||
      text.length > 96 ||
      paginationOpts.numItems > 12
    ) {
      return empty;
    }

    const symbol = text.toUpperCase();
    const terms = searchWords(text);
    if (
      source === "company" &&
      (!terms.length ||
        terms.length > 16 ||
        terms.some((word) => utf8.encode(word).length > 32))
    ) {
      return empty;
    }

    const stocks = ctx.db.query("stocks");
    const result =
      source === "ticker"
        ? await stocks
            .withIndex("by_version_and_symbol", (q) =>
              q
                .eq("version", version)
                .gte("symbol", symbol)
                .lt("symbol", symbol + "\uffff"),
            )
            .paginate(paginationOpts)
        : await stocks
            .withSearchIndex("search_stocks", (q) =>
              q.search("searchText", terms.join(" ")).eq("version", version),
            )
            .paginate(paginationOpts);

    return {
      ...result,
      page: result.page
        .filter((stock) => {
          if (source === "ticker") return true;
          const words = searchWords(stock.searchText);
          return terms.every((term, index) =>
            words.some((word) =>
              index === terms.length - 1
                ? word.startsWith(term)
                : word === term,
            ),
          );
        })
        .map(
          ({ symbol, name }) => findStarterStock(symbol) ?? { symbol, name },
        ),
    };
  },
});
