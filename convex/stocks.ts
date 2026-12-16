import { getAuthUserId } from "@convex-dev/auth/server";
import { asyncMap, pick, pruneNull } from "convex-helpers";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";
import { suggestedSymbols } from "../src/features/stock-search/constants";
import { query, type QueryCtx } from "./_generated/server";
import { stockFields } from "./schema";
import { getActiveVersion } from "./stockSync";

const empty = { page: [], isDone: true, continueCursor: "" };

export async function findCatalogStock(
  ctx: QueryCtx,
  version: number,
  symbol: string,
) {
  const stock = await ctx.db
    .query("stocks")
    .withIndex("by_version_and_symbol", (q) =>
      q.eq("version", version).eq("symbol", symbol),
    )
    .unique();
  return stock && pick(stock, ["symbol", "name"]);
}

export const suggested = query({
  args: {},
  returns: v.array(stockFields),
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return [];
    const version = await getActiveVersion(ctx);
    if (version === undefined) return [];

    const stocks = await asyncMap(suggestedSymbols, (symbol) =>
      findCatalogStock(ctx, version, symbol),
    );
    return pruneNull(stocks);
  },
});

export const search = query({
  args: { term: v.string(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(stockFields),
  handler: async (ctx, { term, paginationOpts }) => {
    if (!(await getAuthUserId(ctx))) return empty;
    const text = term.trim();
    if (!text || text.length > 96 || paginationOpts.numItems > 12) return empty;

    const version = await getActiveVersion(ctx);
    if (version === undefined) return empty;

    const result = await ctx.db
      .query("stocks")
      .withSearchIndex("search_stocks", (q) =>
        q.search("searchText", text).eq("version", version),
      )
      .paginate(paginationOpts);

    return {
      ...result,
      page: result.page.map((stock) => pick(stock, ["symbol", "name"])),
    };
  },
});
