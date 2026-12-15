import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { findStarterStock } from "../src/features/stock-search/lib/find-starter-stock";
import type { Stock } from "../src/features/stock-search/types";
import { internal } from "./_generated/api";
import {
  internalAction,
  internalMutation,
  mutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { getAlpacaData } from "./alpaca";
import { stockFields } from "./schema";

const BATCH_SIZE = 512;
const RETRY_DELAY = 60_000;
const REFRESH_TIMEOUT = 15 * 60_000;
const SEARCH_TEXT_VERSION = 1;

export async function getCatalog(ctx: QueryCtx): Promise<{
  version: number | null;
  status: "ready" | "loading" | "unavailable";
}> {
  const state = await ctx.db.query("stockSync").unique();
  if (state?.activeVersion !== undefined) {
    return { version: state.activeVersion, status: "ready" };
  }
  return {
    version: null,
    status: state?.refresh.status === "failed" ? "unavailable" : "loading",
  };
}

async function scheduleRefresh(ctx: MutationCtx, source: "picker" | "cron") {
  const state = await ctx.db.query("stockSync").unique();
  if (
    source === "picker" &&
    state?.activeSearchTextVersion === SEARCH_TEXT_VERSION
  ) {
    return;
  }
  if (state?.latestSearchTextVersion === SEARCH_TEXT_VERSION) {
    if (state.refresh.status === "running") return;
    if (
      state.refresh.status === "failed" &&
      state.refresh.retryAfter > Date.now()
    ) {
      return;
    }
  }

  const version = (state?.latestVersion ?? 0) + 1;
  const update = {
    latestVersion: version,
    latestSearchTextVersion: SEARCH_TEXT_VERSION,
    refresh: { status: "running" as const },
  };
  if (state) await ctx.db.patch("stockSync", state._id, update);
  else await ctx.db.insert("stockSync", update);
  if (state?.refresh.status === "running") {
    await ctx.scheduler.runAfter(0, internal.stockSync.removeVersion, {
      version: state.latestVersion,
    });
  }
  await ctx.scheduler.runAfter(0, internal.stockSync.refresh, { version });
  await ctx.scheduler.runAfter(REFRESH_TIMEOUT, internal.stockSync.finish, {
    version,
    complete: false,
  });
}

export const prepare = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (await getAuthUserId(ctx)) await scheduleRefresh(ctx, "picker");
  },
});

export const refreshDaily = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await scheduleRefresh(ctx, "cron");
  },
});

async function fetchActiveEquities() {
  const alpaca = getAlpacaData();
  if (!alpaca) return [];
  const assets = await alpaca.assets.getV2Assets({
    status: "active",
    assetClass: "us_equity",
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

export const refresh = internalAction({
  args: { version: v.number() },
  returns: v.null(),
  handler: async (ctx, { version }) => {
    let complete = false;
    try {
      const stocks = await fetchActiveEquities();
      if (!stocks.length) console.warn("Alpaca returned no active equities.");

      for (let start = 0; start < stocks.length; start += BATCH_SIZE) {
        const written: boolean = await ctx.runMutation(
          internal.stockSync.writeBatch,
          {
            version,
            stocks: stocks.slice(start, start + BATCH_SIZE),
          },
        );
        if (!written) return;
      }
      complete = stocks.length > 0;
    } catch {
      console.warn("Could not refresh the Alpaca stock catalog.");
    }
    await ctx.runMutation(internal.stockSync.finish, { version, complete });
  },
});

function buildSearchText({ name, symbol }: Stock) {
  const alias = findStarterStock(symbol)?.name;
  const names = alias && alias !== name ? `${name} ${alias}` : name;
  const words = new Set(names.toLowerCase().match(/[\p{L}\p{N}]+/gu));
  const suffixes = new Set<string>();
  for (const word of words) {
    const characters = Array.from(word);
    for (let start = 1; start <= characters.length - 3; start += 1) {
      const suffix = characters.slice(start).join("");
      if (!words.has(suffix)) suffixes.add(suffix);
    }
  }
  return [names, ...suffixes].join(" ");
}

export const writeBatch = internalMutation({
  args: { version: v.number(), stocks: v.array(stockFields) },
  returns: v.boolean(),
  handler: async (ctx, { version, stocks }) => {
    if (stocks.length > BATCH_SIZE) return false;

    const state = await ctx.db.query("stockSync").unique();
    if (
      state?.latestVersion !== version ||
      state.latestSearchTextVersion !== SEARCH_TEXT_VERSION ||
      state.refresh.status !== "running"
    ) {
      return false;
    }

    await Promise.all(
      stocks.map((stock) =>
        ctx.db.insert("stocks", {
          ...stock,
          version,
          searchText: buildSearchText(stock),
        }),
      ),
    );
    return true;
  },
});

export const finish = internalMutation({
  args: { version: v.number(), complete: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { version, complete }) => {
    const state = await ctx.db.query("stockSync").unique();
    if (
      state?.latestVersion !== version ||
      state.latestSearchTextVersion !== SEARCH_TEXT_VERSION ||
      state.refresh.status !== "running"
    ) {
      return;
    }

    const obsoleteVersion = complete ? state.activeVersion : version;
    if (complete) {
      await ctx.db.patch("stockSync", state._id, {
        activeVersion: version,
        activeSearchTextVersion: SEARCH_TEXT_VERSION,
        refresh: { status: "complete" },
      });
    } else {
      await ctx.db.patch("stockSync", state._id, {
        refresh: { status: "failed", retryAfter: Date.now() + RETRY_DELAY },
      });
    }
    if (obsoleteVersion !== undefined) {
      await ctx.scheduler.runAfter(0, internal.stockSync.removeVersion, {
        version: obsoleteVersion,
      });
    }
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
