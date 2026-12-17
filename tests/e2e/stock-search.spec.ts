import { expect, type Locator } from "@playwright/test";
import { test } from "./fixtures/onboarding";
import { stockPicker } from "./fixtures/stock-picker";

const catalogCompany = /^Test company (\d+)$/;

const suggestedStocks = [
  "AAPL Apple Inc. Common Stock",
  "AMZN Amazon.com, Inc. Common Stock",
  "COST Costco Wholesale Corporation Common Stock",
  "DIS The Walt Disney Company",
  "GOOGL Alphabet Inc. Class A Common Stock",
  "KO The Coca-Cola Company",
  "META Meta Platforms, Inc. Class A Common Stock",
  "MSFT Microsoft Corporation Common Stock",
  "NFLX Netflix, Inc. Common Stock",
  "NVDA NVIDIA Corporation Common Stock",
  "TSLA Tesla, Inc. Common Stock",
  "WMT Walmart Inc. Common Stock",
] as const;

function resultsHeight(results: Locator) {
  return results.evaluate((list) => list.clientHeight);
}

async function selectNewCompany(
  picker: ReturnType<typeof stockPicker>,
  before: ReadonlySet<string>,
) {
  const companies = picker.results.getByText(catalogCompany);
  const newCompany = async () =>
    (await companies.allTextContents()).find((name) => !before.has(name));

  await expect.poll(newCompany).toMatch(catalogCompany);
  const name = await newCompany();
  const number = name?.match(catalogCompany)?.[1];
  if (!number)
    throw new Error("No new catalog company appeared in the results.");

  const symbol = `B${number}`;
  const stock = picker.option(`${symbol} ${name}`);
  await stock.check();
  await expect(stock).toBeChecked();
  await expect(
    picker.selected.getByRole("button", {
      name: `Remove ${symbol}`,
      exact: true,
    }),
  ).toBeVisible();
}

test("search finds a company by its ticker or the start of its name", async ({
  firstPortfolioPage: page,
}) => {
  const { search, option } = stockPicker(page);
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  await expect(option(/^SHOP Shopify/)).toHaveCount(0);

  await search.fill("nvda");
  await expect(option(/^NVDA NVIDIA Corporation Common Stock$/)).toBeVisible();
  await search.fill("NVIDIA Corporation");
  await expect(option(/^NVDA NVIDIA Corporation Common Stock$/)).toBeVisible();
  await search.fill("vidia");
  await expect(
    page.getByRole("status").filter({ hasText: /No matching stocks/ }),
  ).toBeVisible();
  await expect(option(/^NVDA /)).toHaveCount(0);

  await search.fill("apple inc");
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  await search.fill("  advanced mic  ");
  await expect(
    option(/^AMD Advanced Micro Devices, Inc\. Common Stock$/),
  ).toBeVisible();
  await search.fill("Berkshire Hath");
  await expect(option(/^BRK\.A Berkshire Hathaway Class A$/)).toBeVisible();
  await expect(option(/^BRK\.B Berkshire Hathaway Class B$/)).toBeVisible();
  await search.fill("brk.b");
  await expect(option(/^BRK\.B Berkshire Hathaway Class B$/)).toBeVisible();
  await search.fill("shopi");
  await expect(
    option(/^SHOP Shopify Inc\. Class A Subordinate Voting Shares$/),
  ).toBeVisible();
});

test("an empty search explains that nothing matched and clearing it restores suggestions", async ({
  firstPortfolioPage: page,
}) => {
  const { search, results, option } = stockPicker(page);
  const noMatches = page
    .getByRole("status")
    .filter({ hasText: /No matching stocks/ });

  await search.fill("does-not-exist");
  await expect(noMatches).toBeVisible();
  await expect(results).toHaveCount(0);

  await search.clear();
  await expect(noMatches).toHaveCount(0);
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  await expect(
    option(/^MSFT Microsoft Corporation Common Stock$/),
  ).toBeVisible();

  await search.fill("   ");
  await expect(noMatches).toHaveCount(0);
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
});

test("a stock selected from the keyboard stays selected when the query changes", async ({
  firstPortfolioPage: page,
}) => {
  const { search, option, selected } = stockPicker(page);
  const amd = option(/^AMD Advanced Micro Devices, Inc\. Common Stock$/);
  const removeAmd = selected.getByRole("button", {
    name: "Remove AMD",
    exact: true,
  });

  await search.fill("advanced mic");
  await expect(amd).toBeVisible();
  await search.press("Enter");
  await expect(search).toBeFocused();
  await expect(removeAmd).toHaveCount(0);

  await search.press("ArrowDown");
  await expect(amd).toBeFocused();
  await page.keyboard.press("Space");
  await expect(amd).toBeChecked();
  await expect(removeAmd).toBeVisible();

  await search.fill("MSFT");
  const msft = option(/^MSFT Microsoft Corporation Common Stock$/);
  await expect(msft).toBeVisible();
  await expect(msft).not.toBeChecked();
  await expect(removeAmd).toBeVisible();

  await search.fill("amd");
  await expect(amd).toBeChecked();
  await search.fill("does-not-exist");
  await expect(
    page.getByRole("status").filter({ hasText: /No matching stocks/ }),
  ).toBeVisible();
  await expect(removeAmd).toBeVisible();

  await search.clear();
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  await expect(amd).toHaveCount(0);
  await expect(removeAmd).toBeVisible();
});

test("scrolling the results reveals another catalog stock that can be selected", async ({
  firstPortfolioPage: page,
}) => {
  const picker = stockPicker(page);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await picker.search.fill("test company");
  const companies = picker.results.getByText(catalogCompany);
  await expect(companies.first()).toBeVisible();
  const before = new Set(await companies.allTextContents());
  const stableHeight = await resultsHeight(picker.results);

  await picker.results.hover();
  await page.mouse.wheel(0, 1200);
  await selectNewCompany(picker, before);

  expect(await resultsHeight(picker.results)).toBe(stableHeight);
  await picker.search.fill("NVDA");
  await expect(
    picker.option("NVDA NVIDIA Corporation Common Stock"),
  ).toBeInViewport();
});

test("the load more stocks control reveals another catalog stock from the keyboard", async ({
  firstPortfolioPage: page,
}) => {
  const picker = stockPicker(page);
  await picker.search.fill("test company");
  const loadMore = picker.results.getByRole("button", {
    name: "Load more stocks",
    exact: true,
  });
  await expect(loadMore).toBeVisible();

  const companies = picker.results.getByText(catalogCompany);
  const before = new Set(await companies.allTextContents());
  // Scrolling to focus the button would trigger the automatic pagination path.
  await loadMore.evaluate((button) => button.focus({ preventScroll: true }));
  await expect(loadMore).toBeFocused();
  expect(await companies.allTextContents()).toEqual([...before]);

  await page.keyboard.press("Enter");
  await selectNewCompany(picker, before);
});

test("search tells you it is searching and keeps the results area the same size", async ({
  firstPortfolioPage: page,
}) => {
  const { search, results, option } = stockPicker(page);
  const searching = page
    .getByRole("status")
    .filter({ hasText: "Searching stocks…" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  const stableHeight = await resultsHeight(results);
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  try {
    await search.fill("NVDA");
    await expect(searching).toBeVisible();
    await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toHaveCount(0);
    await expect(option(/^NVDA NVIDIA Corporation Common Stock$/)).toHaveCount(
      0,
    );
  } finally {
    await page.clock.resume();
  }

  await expect(option(/^NVDA NVIDIA Corporation Common Stock$/)).toBeVisible();
  await expect(searching).toHaveCount(0);
  expect(await resultsHeight(results)).toBe(stableHeight);
  await search.clear();
  await expect(option(/^AAPL Apple Inc\. Common Stock$/)).toBeVisible();
  expect(await resultsHeight(results)).toBe(stableHeight);
});

test("on a narrow screen, a hidden stock can be removed from the keyboard and focus returns", async ({
  firstPortfolioPage: page,
}) => {
  const { option, search, selected } = stockPicker(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const name of suggestedStocks) await option(name).check();

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = selected.getByRole("button", {
    name: /^\+\d+ more selected stocks$/,
  });
  await overflow.press("Enter");
  const menu = page.getByRole("menu", { name: /more selected stocks/ });
  const removeWalmart = menu.getByRole("menuitem", {
    name: "Remove Walmart Inc. Common Stock (WMT)",
    exact: true,
  });
  const visibleStocks = selected.getByRole("button", { name: /^Remove / });
  const hiddenStocks = menu.getByRole("menuitem");
  const selectionCount = async () =>
    (await visibleStocks.count()) + (await hiddenStocks.count());

  await expect(removeWalmart).toBeVisible();
  await expect.poll(selectionCount).toBe(suggestedStocks.length);
  await expect(overflow).toHaveAccessibleName(
    `+${await hiddenStocks.count()} more selected stocks`,
  );
  await removeWalmart.press("Enter");
  await expect(removeWalmart).toHaveCount(0);
  await expect.poll(selectionCount).toBe(suggestedStocks.length - 1);
  await expect(overflow).toHaveAccessibleName(
    `+${await hiddenStocks.count()} more selected stocks`,
  );

  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(overflow).toBeFocused();
  await search.fill("WMT");
  const walmart = option("WMT Walmart Inc. Common Stock");
  await expect(walmart).toBeVisible();
  await expect(walmart).not.toBeChecked();
});
