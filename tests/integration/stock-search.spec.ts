import { expect } from "@playwright/test";
import { api } from "../../convex/_generated/api";
import { test } from "./fixtures/convex";

test("only signed-in clients receive stock suggestions and search results", async ({
  convex,
  signedInConvex,
}) => {
  const search = {
    term: "NVDA",
    paginationOpts: { numItems: 3, cursor: null },
  };
  await expect(convex.query(api.stocks.suggested, {})).resolves.toEqual([]);
  await expect(convex.query(api.stocks.search, search)).resolves.toMatchObject({
    page: [],
  });

  const stock = { symbol: "NVDA", name: "NVIDIA Corporation Common Stock" };
  await expect(
    signedInConvex.query(api.stocks.suggested, {}),
  ).resolves.toContainEqual(stock);
  await expect(
    signedInConvex.query(api.stocks.search, search),
  ).resolves.toMatchObject({
    page: [stock],
  });
});

test("following the search cursor returns distinct matching stocks", async ({
  signedInConvex,
}) => {
  const search = (cursor: string | null) =>
    signedInConvex.query(api.stocks.search, {
      term: "test comp",
      paginationOpts: { numItems: 3, cursor },
    });

  const first = await search(null);
  expect(first.page).toHaveLength(3);
  expect(first.isDone).toBe(false);

  const second = await search(first.continueCursor);
  expect(second.page).toHaveLength(3);
  const stocks = [...first.page, ...second.page];
  expect(new Set(stocks.map(({ symbol }) => symbol)).size).toBe(6);
  for (const { name } of stocks) expect(name).toMatch(/^Test company /);
});
