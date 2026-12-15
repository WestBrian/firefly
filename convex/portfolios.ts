import { getAuthUserId } from "@convex-dev/auth/server";
import { getOneFrom } from "convex-helpers/server/relationships";
import { ConvexError, v } from "convex/values";
import {
  DEFAULT_PORTFOLIO_NAME,
  MAX_PORTFOLIO_NAME_LENGTH,
  starterStocks,
} from "../src/features/portfolio/constants";
import { findStarterStock } from "../src/features/portfolio/lib/find-starter-stock";
import type { PortfolioErrorData } from "../src/features/portfolio/lib/portfolio-error-data";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";

function getPortfolio(ctx: QueryCtx, ownerId: Id<"users">) {
  return getOneFrom(ctx.db, "portfolios", "by_ownerId", ownerId);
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
  args: { name: v.optional(v.string()), symbols: v.array(v.string()) },
  returns: v.id("portfolios"),
  handler: async (ctx, args) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) {
      throw new ConvexError<PortfolioErrorData>({ code: "UNAUTHENTICATED" });
    }

    const existing = await getPortfolio(ctx, ownerId);
    if (existing) return existing._id;

    const name = args.name?.trim() || DEFAULT_PORTFOLIO_NAME;
    if (name.length > MAX_PORTFOLIO_NAME_LENGTH) {
      throw new ConvexError<PortfolioErrorData>({
        code: "INVALID_PORTFOLIO_NAME",
        maxLength: MAX_PORTFOLIO_NAME_LENGTH,
      });
    }

    const symbols = [...new Set(args.symbols)];
    if (symbols.length === 0) {
      throw new ConvexError<PortfolioErrorData>({
        code: "PORTFOLIO_STOCK_REQUIRED",
      });
    }
    if (
      symbols.length > starterStocks.length ||
      symbols.some((symbol) => !findStarterStock(symbol))
    ) {
      throw new ConvexError<PortfolioErrorData>({
        code: "INVALID_PORTFOLIO_STOCK",
      });
    }

    return await ctx.db.insert("portfolios", { ownerId, name, symbols });
  },
});
