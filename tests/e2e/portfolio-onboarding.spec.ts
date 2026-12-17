import type { Page } from "@playwright/test";
import { signOut, submitEmailSignIn } from "./fixtures/auth";
import { expect, test } from "./fixtures/onboarding";
import { expectSavedPortfolio, portfolioForm } from "./fixtures/portfolio";
import { stockPicker } from "./fixtures/stock-picker";

const apple = {
  label: "AAPL Apple Inc. Common Stock",
  symbol: "AAPL",
  name: "Apple Inc. Common Stock",
};
const microsoft = {
  label: "MSFT Microsoft Corporation Common Stock",
  symbol: "MSFT",
  name: "Microsoft Corporation Common Stock",
};
const amd = {
  label: "AMD Advanced Micro Devices, Inc. Common Stock",
  symbol: "AMD",
  name: "Advanced Micro Devices, Inc. Common Stock",
};
const berkshire = {
  label: "BRK.B Berkshire Hathaway Class B",
  symbol: "BRK.B",
  name: "Berkshire Hathaway Class B",
};

test("the onboarding form stays in place when loading finishes", async ({
  firstPortfolioPage: page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const release = await holdPortfolioLoading(page);
  await page.reload();

  await expect(
    page.getByRole("status").filter({ hasText: "Loading portfolio" }),
  ).toHaveCount(1);
  await expect(stockPicker(page).search).toHaveCount(0);
  await expect(portfolioForm(page).create).toHaveCount(0);

  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const loadingLayout = await formControlPositions(page);

  release();
  await expect(
    page.getByRole("heading", { name: "Create your first portfolio" }),
  ).toBeVisible();
  await expect(stockPicker(page).search).toBeVisible();
  await expect(stockPicker(page).option(apple.label)).toBeVisible();
  expect(await formControlPositions(page)).toEqual(loadingLayout);
});

test("a portfolio requires a stock and saves its trimmed custom name", async ({
  account,
  firstPortfolioPage: page,
}) => {
  const picker = stockPicker(page);
  const form = portfolioForm(page);

  await expect(form.create).toBeDisabled();
  await form.name.fill("  Long-term portfolio  ");
  await expect(form.create).toBeDisabled();

  await picker.option(apple.label).check();
  await picker.option(microsoft.label).check();
  await expect(form.create).toBeEnabled();
  await picker.selected
    .getByRole("button", { name: `Remove ${apple.symbol}`, exact: true })
    .click();
  await picker.selected
    .getByRole("button", { name: `Remove ${microsoft.symbol}`, exact: true })
    .click();
  await expect(form.create).toBeDisabled();

  await picker.option(microsoft.label).check();
  await expect(form.create).toBeEnabled();
  await form.create.click();

  await expectSavedPortfolio(page, "Long-term portfolio", microsoft);
  await page.reload();
  await expectSavedPortfolio(page, "Long-term portfolio", microsoft);

  await signOut(page);
  await submitEmailSignIn(page, account);
  await expectSavedPortfolio(page, "Long-term portfolio", microsoft);
  await expect(form.name).toHaveCount(0);
});

test("a blank name saves the shown default portfolio name", async ({
  firstPortfolioPage: page,
}) => {
  const form = portfolioForm(page);

  await expect(form.name).toHaveValue("");
  await expect(form.name).toHaveAttribute("placeholder", "My First Portfolio");
  await expect(form.create).toBeDisabled();

  await stockPicker(page).option(apple.label).check();
  await expect(form.create).toBeEnabled();
  await form.create.click();

  await expectSavedPortfolio(page, "My First Portfolio", apple);
  await page.reload();
  await expectSavedPortfolio(page, "My First Portfolio", apple);
});

test("stocks selected across searches are saved in the first portfolio", async ({
  firstPortfolioPage: page,
}) => {
  const picker = stockPicker(page);
  const form = portfolioForm(page);

  await expect(picker.option(apple.label)).toBeVisible();
  await expect(picker.option(amd.label)).toHaveCount(0);
  await picker.search.fill("advanced mic");
  await picker.option(amd.label).check();
  await picker.search.fill("brk.b");
  await picker.option(berkshire.label).check();
  await form.name.fill("Research watchlist");
  await form.create.click();

  await expectSavedPortfolio(page, "Research watchlist", amd, berkshire);
  await page.reload();
  await expectSavedPortfolio(page, "Research watchlist", amd, berkshire);
});

async function holdPortfolioLoading(page: Page) {
  const pending: Array<() => void> = [];
  let hold = true;
  await page.routeWebSocket("**/sync", (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      if (hold) pending.push(() => socket.send(message));
      else socket.send(message);
    });
  });

  return () => {
    hold = false;
    for (const send of pending.splice(0)) send();
  };
}

async function formControlPositions(page: Page) {
  const search = await page
    .getByRole("searchbox", { name: "Choose stocks", includeHidden: true })
    .boundingBox();
  const create = await page
    .getByRole("button", { name: "Create portfolio", includeHidden: true })
    .boundingBox();

  if (!search || !create)
    throw new Error("Onboarding controls have no layout.");
  return { searchTop: search.y, createTop: create.y };
}
