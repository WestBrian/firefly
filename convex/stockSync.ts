import { v } from "convex/values";
import { findStarterStock } from "../src/features/stock-search/lib/find-starter-stock";
import localStocks from "../fixtures/stocks.json";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  type QueryCtx,
} from "./_generated/server";
import { fetchActiveEquities } from "./alpaca";
import { isLocalDeployment } from "./deployment";
import { stockFields } from "./schema";

const BATCH_SIZE = 512;

export async function getActiveVersion(ctx: QueryCtx) {
  return (await ctx.db.query("stockSync").unique())?.activeVersion;
}

export const sync = internalAction({
  args: { refresh: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, { refresh = false }) => {
    const version: number | null = await ctx.runMutation(
      internal.stockSync.begin,
      { refresh },
    );
    if (version === null) return;

    const equities = isLocalDeployment
      ? Object.entries(localStocks).map(([symbol, name]) => ({ symbol, name }))
      : await fetchActiveEquities();
    for (let start = 0; start < equities.length; start += BATCH_SIZE) {
      const written: boolean = await ctx.runMutation(
        internal.stockSync.writeBatch,
        {
          version,
          stocks: equities.slice(start, start + BATCH_SIZE),
          last: start + BATCH_SIZE >= equities.length,
        },
      );
      if (!written) return;
    }
  },
});

export const begin = internalMutation({
  args: { refresh: v.boolean() },
  returns: v.union(v.number(), v.null()),
  handler: async (ctx, { refresh }) => {
    const state = await ctx.db.query("stockSync").unique();
    if (!refresh && state?.activeVersion !== undefined) return null;

    const latestVersion = (state?.latestVersion ?? 0) + 1;
    if (state) {
      if (state.latestVersion !== state.activeVersion) {
        await ctx.scheduler.runAfter(0, internal.stockSync.removeVersion, {
          version: state.latestVersion,
        });
      }
      await ctx.db.patch("stockSync", state._id, { latestVersion });
    } else {
      await ctx.db.insert("stockSync", { latestVersion });
    }
    return latestVersion;
  },
});

export const writeBatch = internalMutation({
  args: {
    version: v.number(),
    stocks: v.array(stockFields),
    last: v.boolean(),
  },
  returns: v.boolean(),
  handler: async (ctx, { version, stocks, last }) => {
    const state = await ctx.db.query("stockSync").unique();
    if (state?.latestVersion !== version || state.activeVersion === version)
      return false;

    await Promise.all(
      stocks.map(({ symbol, name }) =>
        ctx.db.insert("stocks", {
          symbol,
          name: findStarterStock(symbol)?.name ?? name,
          version,
          searchText: `${symbol} ${name}`,
        }),
      ),
    );

    if (last) {
      await ctx.db.patch("stockSync", state._id, { activeVersion: version });
      if (state.activeVersion !== undefined) {
        await ctx.scheduler.runAfter(0, internal.stockSync.removeVersion, {
          version: state.activeVersion,
        });
      }
    }
    return true;
  },
});

export const removeVersion = internalMutation({
  args: { version: v.number() },
  returns: v.null(),
  handler: async (ctx, { version }) => {
    const stocks = await ctx.db
      .query("stocks")
      .withIndex("by_version_and_symbol", (q) => q.eq("version", version))
      .take(BATCH_SIZE);
    await Promise.all(
      stocks.map((stock) => ctx.db.delete("stocks", stock._id)),
    );
    if (stocks.length === BATCH_SIZE) {
      await ctx.scheduler.runAfter(0, internal.stockSync.removeVersion, {
        version,
      });
    }
  },
});
