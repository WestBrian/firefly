import { expect } from "@playwright/test";
import { api } from "../../convex/_generated/api";
import { test } from "./fixtures/convex";

test("a signed-out client cannot create a portfolio", async ({ convex }) => {
  await expect(
    convex.mutation(api.portfolios.createFirst, { symbols: ["AAPL"] }),
  ).rejects.toMatchObject({ data: { code: "UNAUTHENTICATED" } });
});

test("uncatalogued symbols are rejected without saving a partial portfolio", async ({
  signedInConvex,
}) => {
  for (const symbol of ["INVALID!", "OLD", "BTC/USD", "JPM"]) {
    await expect(
      signedInConvex.mutation(api.portfolios.createFirst, {
        symbols: ["AMD", symbol],
      }),
      `Expected ${symbol} to be rejected`,
    ).rejects.toMatchObject({ data: { code: "INVALID_PORTFOLIO_STOCK" } });
  }

  await expect(
    signedInConvex.query(api.portfolios.getMine, {}),
  ).resolves.toBeNull();
});

test("a portfolio stores each requested stock once", async ({
  signedInConvex,
}) => {
  await signedInConvex.mutation(api.portfolios.createFirst, {
    name: "Watchlist",
    symbols: ["NVDA", "BRK.B", "NVDA"],
  });

  await expect(
    signedInConvex.query(api.portfolios.getMine, {}),
  ).resolves.toEqual({
    name: "Watchlist",
    stocks: [
      { symbol: "NVDA", name: "NVIDIA Corporation Common Stock" },
      { symbol: "BRK.B", name: "Berkshire Hathaway Class B" },
    ],
  });
});
