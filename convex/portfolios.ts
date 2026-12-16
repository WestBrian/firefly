import { getAuthUserId } from "@convex-dev/auth/server";
import { asyncMap, pick } from "convex-helpers";
import { getOneFrom } from "convex-helpers/server/relationships";
import { ConvexError, v } from "convex/values";
import {
  DEFAULT_PORTFOLIO_NAME,
  MAX_PORTFOLIO_NAME_LENGTH,
  MAX_PORTFOLIO_STOCKS,
} from "../src/features/portfolio-onboarding/constants";
import type { PortfolioErrorData } from "../src/features/portfolio-onboarding/lib/portfolio-error-data";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { stockFields } from "./schema";
import { getActiveVersion } from "./stockSync";
import { findCatalogStock } from "./stocks";

function getPortfolio(ctx: QueryCtx, ownerId: Id<"users">) {
  return getOneFrom(ctx.db, "portfolios", "by_ownerId", ownerId);
}

export const getMine = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      name: v.string(),
      stocks: v.array(stockFields),
    }),
  ),
  handler: async (ctx) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) return null;

    const portfolio = await getPortfolio(ctx, ownerId);
    return portfolio && pick(portfolio, ["name", "stocks"]);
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
    if (symbols.length > MAX_PORTFOLIO_STOCKS) {
      throw new ConvexError<PortfolioErrorData>({
        code: "TOO_MANY_PORTFOLIO_STOCKS",
      });
    }

    const version = await getActiveVersion(ctx);
    if (version === undefined) {
      throw new ConvexError<PortfolioErrorData>({
        code: "INVALID_PORTFOLIO_STOCK",
      });
    }
    const stocks = await asyncMap(symbols, async (symbol) => {
      const stock = await findCatalogStock(ctx, version, symbol);
      if (!stock) {
        throw new ConvexError<PortfolioErrorData>({
          code: "INVALID_PORTFOLIO_STOCK",
        });
      }
      return stock;
    });

    return await ctx.db.insert("portfolios", {
      ownerId,
      name,
      stocks,
    });
  },
});
