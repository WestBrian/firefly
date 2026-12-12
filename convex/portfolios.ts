import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import {
  MAX_PORTFOLIO_NAME_LENGTH,
  starterStocks,
} from "../src/features/portfolio/lib/constants";
import { findStarterStock } from "../src/features/portfolio/lib/find-starter-stock";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";

function getPortfolio(ctx: QueryCtx, ownerId: Id<"users">) {
  return ctx.db
    .query("portfolios")
    .withIndex("by_ownerId", (q) => q.eq("ownerId", ownerId))
    .unique();
}

export const getMine = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({ name: v.string(), symbols: v.array(v.string()) }),
  ),
  handler: async (ctx) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) return null;

    const portfolio = await getPortfolio(ctx, ownerId);
    return portfolio
      ? { name: portfolio.name, symbols: portfolio.symbols }
      : null;
  },
});

export const createFirst = mutation({
  args: { name: v.string(), symbols: v.array(v.string()) },
  returns: v.id("portfolios"),
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) throw new ConvexError("Sign in to create a portfolio.");

    const existing = await getPortfolio(ctx, ownerId);
    if (existing) return existing._id;

    const name = args.name.trim();
    if (name.length === 0 || name.length > MAX_PORTFOLIO_NAME_LENGTH) {
      throw new ConvexError(
        `Enter a portfolio name with 1 to ${MAX_PORTFOLIO_NAME_LENGTH} characters.`,
      );
    }

    const symbols = [...new Set(args.symbols)];
    if (symbols.length === 0) {
      throw new ConvexError("Select at least one stock.");
    }
    if (
      symbols.length > starterStocks.length ||
      symbols.some((symbol) => !findStarterStock(symbol))
    ) {
      throw new ConvexError("Select stocks from the starter catalog.");
    }

    return await ctx.db.insert("portfolios", { ownerId, name, symbols });
  },
});
