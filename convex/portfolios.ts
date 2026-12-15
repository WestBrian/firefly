import { getAuthUserId } from "@convex-dev/auth/server";
import { getOneFrom } from "convex-helpers/server/relationships";
import { ConvexError, v } from "convex/values";
import {
  DEFAULT_PORTFOLIO_NAME,
  MAX_PORTFOLIO_NAME_LENGTH,
  MAX_PORTFOLIO_STOCKS,
} from "../src/features/portfolio-onboarding/constants";
import type { PortfolioErrorData } from "../src/features/portfolio-onboarding/lib/portfolio-error-data";
import { findStarterStock } from "../src/features/stock-search/lib/find-starter-stock";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { stockFields } from "./schema";
import { getCatalog } from "./stockSync";

function getPortfolio(ctx: QueryCtx, ownerId: Id<"users">) {
  return getOneFrom(ctx.db, "portfolios", "by_ownerId", ownerId);
}

export const getMine = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      name: v.string(),
      symbols: v.array(v.string()),
      stocks: v.array(stockFields),
    }),
  ),
  handler: async (ctx) => {
    const ownerId = await getAuthUserId(ctx);
    if (!ownerId) return null;

    const portfolio = await getPortfolio(ctx, ownerId);
    return portfolio
      ? {
          name: portfolio.name,
          symbols: portfolio.symbols,
          stocks:
            portfolio.stocks ??
            portfolio.symbols.map(
              (symbol) => findStarterStock(symbol) ?? { symbol, name: symbol },
            ),
        }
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
    if (symbols.length > MAX_PORTFOLIO_STOCKS) {
      throw new ConvexError<PortfolioErrorData>({
        code: "TOO_MANY_PORTFOLIO_STOCKS",
      });
    }

    const { version } = await getCatalog(ctx);
    const stocks = await Promise.all(
      symbols.map(async (symbol) => {
        const starter = findStarterStock(symbol);
        if (starter) return starter;
        const stock =
          version === null
            ? null
            : await ctx.db
                .query("stocks")
                .withIndex("by_version_and_symbol", (q) =>
                  q.eq("version", version).eq("symbol", symbol),
                )
                .unique();
        if (!stock) {
          throw new ConvexError<PortfolioErrorData>({
            code: "INVALID_PORTFOLIO_STOCK",
          });
        }
        return { symbol: stock.symbol, name: stock.name };
      }),
    );

    return await ctx.db.insert("portfolios", {
      ownerId,
      name,
      symbols,
      stocks,
    });
  },
});
