import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Stock } from "../src/features/portfolio-onboarding/types";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import { fetchActiveEquities } from "./alpaca";
import { stockFields } from "./schema";

const PAGE_SIZE = 512;
const MAX_PAGES = 128;
const REFRESH_INTERVAL = 24 * 60 * 60 * 1000;
const RETRY_INTERVAL = 60 * 1000;

export const prepare = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return;
    const state = await ctx.db.query("stockRefresh").unique();
    const now = Date.now();
    if (state && state.nextAttempt > now) return;

    const pending = { pending: true, nextAttempt: now + RETRY_INTERVAL };
    if (state) await ctx.db.patch("stockRefresh", state._id, pending);
    else await ctx.db.insert("stockRefresh", pending);
    await ctx.scheduler.runAfter(0, internal.stockCatalog.refresh, {
      attempt: pending.nextAttempt,
    });
  },
});

function catalogPages(assets: unknown) {
  if (!Array.isArray(assets)) return [];
  const stocks = new Map<string, Stock>();
  for (const asset of assets) {
    if (
      asset?.class === "us_equity" &&
      asset.status === "active" &&
      typeof asset.symbol === "string" &&
      asset.symbol &&
      typeof asset.name === "string" &&
      asset.name
    ) {
      stocks.set(asset.symbol, { symbol: asset.symbol, name: asset.name });
    }
  }
  if (stocks.size > PAGE_SIZE * MAX_PAGES) return [];
  const sorted = [...stocks.values()].sort((a, b) =>
    a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0,
  );
  const pages = [];
  for (let i = 0; i < sorted.length; i += PAGE_SIZE) {
    pages.push(sorted.slice(i, i + PAGE_SIZE));
  }
  return pages;
}

export const refresh = internalAction({
  args: { attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { attempt }) => {
    const assets = await fetchActiveEquities().catch(() => {
      console.warn("Could not reach the Alpaca asset catalog.");
      return null;
    });
    await ctx.runMutation(internal.stockCatalog.finishRefresh, {
      attempt,
      pages: catalogPages(assets),
    });
  },
});

export const finishRefresh = internalMutation({
  args: { attempt: v.number(), pages: v.array(v.array(stockFields)) },
  returns: v.null(),
  handler: async (ctx, { attempt, pages }) => {
    const state = await ctx.db.query("stockRefresh").unique();
    if (!state || state.nextAttempt !== attempt) return;
    await ctx.db.patch("stockRefresh", state._id, {
      pending: false,
      nextAttempt:
        Date.now() + (pages.length ? REFRESH_INTERVAL : RETRY_INTERVAL),
    });
    if (!pages.length) return;
    const existing = await ctx.db.query("stockPages").take(MAX_PAGES);
    for (const page of existing) await ctx.db.delete("stockPages", page._id);
    for (const stocks of pages) {
      await ctx.db.insert("stockPages", {
        firstSymbol: stocks[0].symbol,
        stocks,
      });
    }
  },
});

export const listPages = query({
  args: {},
  returns: v.union(v.null(), v.array(v.array(stockFields))),
  handler: async (ctx) => {
    if (!(await getAuthUserId(ctx))) return [];
    const pages = await ctx.db
      .query("stockPages")
      .withIndex("by_firstSymbol")
      .take(MAX_PAGES);
    if (pages.length) return pages.map((page) => page.stocks);
    const state = await ctx.db.query("stockRefresh").unique();
    return state && !state.pending ? [] : null;
  },
});
