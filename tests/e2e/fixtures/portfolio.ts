import { expect, type Page } from "@playwright/test";

export function portfolioForm(page: Page) {
  return {
    name: page.getByLabel("Portfolio name (optional)", { exact: true }),
    create: page.getByRole("button", { name: "Create portfolio", exact: true }),
  };
}

export async function expectSavedPortfolio(
  page: Page,
  name: string,
  ...stocks: { symbol: string; name: string }[]
) {
  const dashboard = page.getByRole("main");
  await expect(
    dashboard.getByRole("heading", { level: 1, name, exact: true }),
  ).toBeVisible();
  await expect(
    dashboard.getByRole("heading", { name: "Tracked stocks", exact: true }),
  ).toBeVisible();

  const rows = dashboard.getByRole("listitem");
  await expect(rows).toHaveCount(stocks.length);
  for (const stock of stocks) {
    const row = rows.filter({
      has: page.getByText(stock.symbol, { exact: true }),
    });
    await expect(row.getByText(stock.name, { exact: true })).toBeVisible();
  }
}
