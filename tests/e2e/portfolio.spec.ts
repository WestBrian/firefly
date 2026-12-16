import { expect, test } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../convex/_generated/api";
import {
  createVerifiedAccount,
  newEmailAccount,
  signOut,
  submitEmailSignIn,
} from "./fixtures/auth";

test("creating a portfolio without a session returns a structured error", async () => {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) throw new Error("Run the suite with npm run test:e2e.");

  const client = new ConvexHttpClient(url);
  await expect(
    client.mutation(api.portfolios.createFirst, {
      name: "Long-term portfolio",
      symbols: ["AAPL"],
    }),
  ).rejects.toMatchObject({ data: { code: "UNAUTHENTICATED" } });
});

test("the portfolio skeleton uses the same dimensions as the onboarding form", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createVerifiedAccount(page, newEmailAccount());

  const pendingMessages: (() => void)[] = [];
  let holdMessages = true;
  await page.routeWebSocket("**/sync", (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => {
      if (holdMessages) pendingMessages.push(() => socket.send(message));
      else socket.send(message);
    });
  });
  await page.reload();

  const card = page
    .locator('[data-slot="card"]')
    .filter({ hasText: "Create your first portfolio" });
  const loading = card
    .getByRole("status")
    .filter({ hasText: "Loading portfolio" });
  await expect(loading).toHaveCount(1);
  await expect(card.locator("[inert]").first()).toBeAttached();
  await expect(card.getByRole("searchbox")).toHaveCount(0);
  await expect(
    card.getByRole("button", { name: "Create portfolio" }),
  ).toHaveCount(0);

  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const measure = () =>
    card.evaluate((element) => ({
      cardHeight: element.getBoundingClientRect().height,
      searchTop: element
        .querySelector('[type="search"]')
        ?.getBoundingClientRect().top,
      buttonTop: element
        .querySelector('[type="submit"]')
        ?.getBoundingClientRect().top,
    }));
  const skeletonLayout = await measure();

  holdMessages = false;
  pendingMessages.splice(0).forEach((send) => send());
  await expect(
    card.getByRole("heading", { name: "Create your first portfolio" }),
  ).toBeVisible();
  await expect(
    card
      .getByRole("list", { name: "Stock search results" })
      .getByRole("checkbox"),
  ).toHaveCount(6);
  expect(await measure()).toEqual(skeletonLayout);
});

test("first sign-in requires a stock and saves a custom portfolio name", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);

  const name = page.getByLabel("Portfolio name (optional)", { exact: true });
  const search = page.getByRole("searchbox", {
    name: "Choose stocks",
    exact: true,
  });
  const create = page.getByRole("button", {
    name: "Create portfolio",
    exact: true,
  });

  await expect(create).toBeDisabled();
  await name.fill("  Long-term portfolio  ");
  await expect(create).toBeDisabled();
  await search.fill("Apple");
  const appleStock = page.getByRole("checkbox", {
    name: "AAPL Apple Inc. Common Stock",
  });
  await expect(appleStock).toBeVisible();
  const createTop = () =>
    create.evaluate((button) => button.getBoundingClientRect().top + scrollY);
  const beforeSelection = await createTop();
  const appleRow = page.locator("label").filter({ has: appleStock });
  const appleIconPath = appleRow.locator("svg path").first();
  await appleIconPath.evaluate((path) => {
    const shapes = new Set<string | null>();
    const observer = new MutationObserver(() => {
      shapes.add(path.getAttribute("d"));
      if (shapes.size < 2) return;
      path.setAttribute("data-test-morphed", "true");
      observer.disconnect();
    });
    observer.observe(path, { attributeFilter: ["d"] });
  });
  await appleStock.check();
  await expect(appleIconPath).toHaveAttribute("d", "M 5 12 L 10 17 L 20 7");
  await expect(appleIconPath).toHaveAttribute("data-test-morphed", "true");
  await expect(
    page.getByRole("button", { name: "Remove AAPL", exact: true }),
  ).toBeVisible();
  expect(await createTop()).toBe(beforeSelection);
  await page.mouse.move(0, 0);
  const rowBackground = () =>
    appleRow.evaluate((row) => getComputedStyle(row).backgroundColor);
  const selectedBackground = await rowBackground();
  await appleRow.hover();
  await expect.poll(rowBackground).not.toBe(selectedBackground);
  await name.fill("   ");
  await expect(create).toBeEnabled();
  await name.fill("  Long-term portfolio  ");
  await expect(create).toBeEnabled();

  await search.fill("MSFT");
  await page
    .getByRole("checkbox", { name: "MSFT Microsoft Corporation Common Stock" })
    .check();
  const appleBadge = page.getByRole("button", {
    name: "Remove AAPL",
    exact: true,
  });
  const selected = page.getByRole("list", { name: "Selected stocks" });
  await appleBadge.evaluate((button) => {
    const badge = button.closest("li");
    const row = badge?.parentElement;
    if (!badge || !row) throw new Error("Could not find the Apple badge");

    const sampleExit = () => {
      if (!badge.isConnected) return;
      const opacity = Number(getComputedStyle(badge).opacity);
      if (badge.inert && opacity > 0 && opacity < 1) {
        row.setAttribute("data-test-faded-badge", button.textContent ?? "");
        return;
      }
      requestAnimationFrame(sampleExit);
    };
    requestAnimationFrame(sampleExit);
  });
  await appleBadge.click();
  await expect(appleBadge).toHaveCount(0);
  await expect(selected).toHaveAttribute("data-test-faded-badge", "AAPL");
  await page.getByRole("button", { name: "Remove MSFT", exact: true }).click();
  await expect(create).toBeDisabled();
  await page
    .getByRole("checkbox", { name: "MSFT Microsoft Corporation Common Stock" })
    .check();
  await create.click();

  const portfolio = page.getByRole("heading", {
    name: "Long-term portfolio",
    exact: true,
  });
  await expect(portfolio).toBeVisible();
  await expect(page.getByText("MSFT", { exact: true })).toBeVisible();
  await expect(page.getByText("AAPL", { exact: true })).toHaveCount(0);

  await page.reload();
  await expect(portfolio).toBeVisible();
  await signOut(page);
  await submitEmailSignIn(page, account);
  await expect(portfolio).toBeVisible();
  await expect(name).toHaveCount(0);
});

test("first sign-in uses the default portfolio name when left blank", async ({
  page,
}) => {
  await createVerifiedAccount(page, newEmailAccount());
  const name = page.getByLabel("Portfolio name (optional)", { exact: true });
  const create = page.getByRole("button", {
    name: "Create portfolio",
    exact: true,
  });
  await expect(name).toHaveValue("");
  await expect(name).toHaveAttribute("placeholder", "My First Portfolio");
  await expect(create).toBeDisabled();
  await page
    .getByRole("checkbox", { name: "AAPL Apple Inc. Common Stock" })
    .check();
  await create.click();
  await expect(
    page.getByRole("heading", { name: "My First Portfolio", exact: true }),
  ).toBeVisible();
});

test("search finds stocks outside the suggestions and saves them across reloads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createVerifiedAccount(page, newEmailAccount());
  const search = page.getByRole("searchbox", { name: "Choose stocks" });
  const results = page.getByRole("list", { name: "Stock search results" });
  const options = results.getByRole("checkbox");

  await search.fill("B1");
  await expect(results.getByRole("checkbox", { name: /^B1/ })).toHaveCount(12);
  await search.fill("Berkshire Hath");
  await expect(results.getByRole("checkbox", { name: /^BRK\./ })).toHaveCount(
    2,
  );
  await search.fill("apple inc");
  await expect(
    results.getByRole("checkbox", {
      name: "AAPL Apple Inc. Common Stock",
      exact: true,
    }),
  ).toBeVisible();
  await search.fill("  advanced mic  ");
  const amd = results.getByRole("checkbox", { name: /AMD Advanced Micro/ });
  await expect(amd).toBeVisible();
  await search.press("ArrowDown");
  await expect(amd).toBeFocused();
  await page.keyboard.press("Space");
  await expect(amd).toBeChecked();
  await search.fill("brk.b");
  await results.getByRole("checkbox", { name: /^BRK\.B Berkshire/i }).check();
  await search.fill("does-not-exist");
  await expect(page.getByText(/No matching stocks/)).toBeVisible();
  await search.fill("amd");
  await expect(amd).toBeChecked();
  await search.clear();
  await expect(options).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Remove AMD" })).toBeVisible();
  await page.getByRole("button", { name: "Create portfolio" }).click();
  await expect(
    page.getByRole("heading", { name: "Tracked stocks" }),
  ).toBeVisible();
  await page.reload();
  for (const symbol of ["AMD", "BRK.B"]) {
    await expect(page.getByText(symbol, { exact: true })).toBeVisible();
  }
  await expect(page.getByText(/Advanced Micro Devices/)).toBeVisible();
  await expect(page.getByText(/Berkshire Hathaway/i)).toBeVisible();
});

test("search replaces suggestions in a fixed grid and scrolls through more matches", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await createVerifiedAccount(page, newEmailAccount());
  const input = page.getByRole("searchbox");
  const grid = page.getByRole("list", { name: "Stock search results" });
  const options = grid.getByRole("checkbox");
  const height = () => grid.evaluate((list) => list.clientHeight);
  const columns = () =>
    grid.evaluate(
      (list) => getComputedStyle(list).gridTemplateColumns.split(" ").length,
    );
  const scroll = () =>
    grid.evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(options).toHaveCount(12);
  const desktop = await height();
  await expect.poll(columns).toBe(3);

  await input.fill("vidia");
  await expect(page.getByText(/No matching stocks/)).toBeVisible();
  await input.fill("NVDA");
  const nvidia = grid.getByRole("checkbox", {
    name: "NVDA NVIDIA Corporation Common Stock",
  });
  await expect(options).toHaveCount(1);
  await nvidia.check();
  expect(await height()).toBe(desktop);
  await input.fill("Nvid");
  await expect(nvidia).toBeChecked();
  await input.fill("test company");
  await expect(options).toHaveCount(12);
  await expect.poll(columns).toBe(3);
  expect(await height()).toBe(desktop);
  await scroll();
  await expect(options.nth(12)).toBeInViewport();
  expect(await grid.evaluate((list) => list.scrollTop)).toBeGreaterThan(0);
  expect(await height()).toBe(desktop);
  await options.nth(12).check();
  await input.clear();
  await expect(options).toHaveCount(12);
  await expect(nvidia).toBeChecked();
  expect(await grid.evaluate((list) => list.scrollTop)).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(options).toHaveCount(6);
  const mobile = await height();
  await input.fill("B1");
  await expect(options).toHaveCount(12);
  await expect.poll(columns).toBe(1);
  await scroll();
  await expect(options.nth(12)).toBeVisible();
  expect(await height()).toBe(mobile);
  await input.fill("shopi");
  await expect(options.first()).toHaveAccessibleName(/^SHOP Shopify/);
  expect(await grid.evaluate((list) => list.scrollTop)).toBe(0);
  expect(await height()).toBe(mobile);
});

test("search shows a skeleton and bordered fades only at edges with more results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await createVerifiedAccount(page, newEmailAccount());
  const input = page.getByRole("searchbox");
  const grid = page.getByRole("list", { name: "Stock search results" });
  const top = page.locator('[data-slot="scroll-fade-top"]');
  const bottom = page.locator('[data-slot="scroll-fade-bottom"]');
  const height = await grid.evaluate((list) => list.clientHeight);
  const stockRow = grid.locator('[data-slot="stock-row"]').first();
  const rowHeight = await stockRow.evaluate((row) => row.clientHeight);

  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  await input.fill("B99");
  const loading = page
    .getByRole("status")
    .filter({ hasText: "Searching stocks" });
  const skeletonRow = loading.locator('[data-slot="skeleton"]').first();
  await expect(skeletonRow).toBeVisible();
  expect(await skeletonRow.evaluate((row) => row.clientHeight)).toBe(rowHeight);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  expect(await loading.evaluate((element) => element.clientHeight)).toBe(
    height,
  );
  await page.clock.resume();
  await expect(grid.getByRole("checkbox")).toHaveCount(11);
  expect(await grid.evaluate((list) => list.clientHeight)).toBe(height);
  await expect(top).toHaveCSS("opacity", "0");
  await expect(bottom).toHaveCSS("opacity", "0");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(bottom).toHaveCSS("opacity", "1");
  await expect(bottom).toHaveCSS("border-width", "0px 0px 1px");
  await expect(top).toHaveCSS("opacity", "0");
  await grid.evaluate((list) =>
    list.scrollTo(0, (list.scrollHeight - list.clientHeight) / 2),
  );
  await expect(top).toHaveCSS("opacity", "1");
  await expect(bottom).toHaveCSS("opacity", "1");
  await grid.evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(bottom).toHaveCSS("opacity", "0");
  await expect(top).toHaveCSS("opacity", "1");
  await expect(top).toHaveCSS("border-width", "1px 0px 0px");
  await input.clear();
  await expect(top).toHaveCSS("opacity", "0");
  await expect(bottom).toHaveCSS("opacity", "0");
});

test("stock search pages results and portfolio creation validates the same catalog", async ({
  page,
}) => {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) throw new Error("Run the suite with npm run test:e2e.");
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);
  const client = new ConvexHttpClient(url);
  const search = (term: string, cursor: string | null = null) =>
    client.query(api.stocks.search, {
      term,
      paginationOpts: { numItems: 12, cursor },
    });
  await expect(search("AMD")).resolves.toMatchObject({ page: [] });
  const session = await client.mutation(
    api.auth.signInWithEmailPassword,
    account,
  );
  if (session.status !== "complete") throw new Error("Sign-in failed");
  client.setAuth(session.tokens.accessToken);
  const suggestions = await client.query(api.stocks.suggested, {});
  expect(suggestions.map(({ symbol }) => symbol)).toEqual([
    "AAPL",
    "AMZN",
    "COST",
    "DIS",
    "GOOGL",
    "KO",
    "META",
    "MSFT",
    "NFLX",
    "NVDA",
    "TSLA",
    "WMT",
  ]);
  expect(suggestions[0]).toEqual({
    symbol: "AAPL",
    name: "Apple Inc. Common Stock",
  });
  await page.getByRole("searchbox").fill("AMD");
  await expect(page.getByRole("checkbox", { name: /^AMD / })).toBeVisible();
  const first = await search("test comp");
  expect(first.page).toHaveLength(12);
  expect(first.isDone).toBe(false);
  const next = await search("test comp", first.continueCursor);
  expect(
    new Set([...first.page, ...next.page].map((stock) => stock.symbol)).size,
  ).toBe(24);
  expect(Object.keys(first.page[0]).sort()).toEqual(["name", "symbol"]);
  expect((await search("  ")).page).toEqual([]);
  for (const term of ["nvid", "NVDA"]) {
    expect((await search(term)).page).toContainEqual({
      symbol: "NVDA",
      name: "NVIDIA Corporation Common Stock",
    });
  }
  expect((await search("vidia")).page).toEqual([]);
  expect((await search("brk.")).page.map((stock) => stock.symbol)).toEqual(
    expect.arrayContaining(["BRK.A", "BRK.B"]),
  );
  for (const symbol of ["INVALID!", "OLD", "BTC/USD", "JPM"]) {
    await expect(
      client.mutation(api.portfolios.createFirst, { symbols: ["AMD", symbol] }),
    ).rejects.toMatchObject({ data: { code: "INVALID_PORTFOLIO_STOCK" } });
  }
  await expect(client.query(api.portfolios.getMine, {})).resolves.toBeNull();
  await client.mutation(api.portfolios.createFirst, {
    name: "Watchlist",
    symbols: ["NVDA", "BRK.B", "NVDA"],
  });
  await expect(client.query(api.portfolios.getMine, {})).resolves.toEqual({
    name: "Watchlist",
    stocks: [
      { symbol: "NVDA", name: "NVIDIA Corporation Common Stock" },
      { symbol: "BRK.B", name: "Berkshire Hathaway Class B" },
    ],
  });
});

test("selected stocks that do not fit are counted on the same line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createVerifiedAccount(page, newEmailAccount());

  const create = page.getByRole("button", { name: "Create portfolio" });
  const buttonFillsRow = () =>
    create.evaluate(
      (button) =>
        button instanceof HTMLButtonElement &&
        button.offsetWidth === button.parentElement?.clientWidth,
    );
  await expect.poll(buttonFillsRow).toBe(true);

  const options = page
    .getByRole("list", { name: "Stock search results" })
    .getByRole("checkbox");
  const search = page.getByRole("searchbox", {
    name: "Choose stocks",
    exact: true,
  });
  const walmart = page.getByRole("checkbox", {
    name: "WMT Walmart Inc. Common Stock",
  });
  await expect(options).toHaveCount(6);
  await expect(walmart).toHaveCount(0);
  await search.fill("Visa");
  await expect(
    page.getByRole("checkbox", {
      name: "V Visa Inc. Class A Common Stock",
      exact: true,
    }),
  ).toBeVisible();
  await search.fill("WMT");
  await expect(walmart).toBeVisible();
  await search.clear();
  await expect(options).toHaveCount(6);
  await options.first().check();

  const selected = page.getByRole("list", { name: "Selected stocks" });
  const visibleBadges = selected.getByRole("button", { name: /^Remove / });
  const firstBadgeLeft = () =>
    visibleBadges.first().evaluate((badge) => badge.parentElement?.offsetLeft);
  const initialLeft = await firstBadgeLeft();
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(options).toHaveCount(12);
  for (const option of (await options.all()).slice(1)) await option.check();
  await expect
    .poll(async () => {
      const [badges, button] = await Promise.all([
        selected.boundingBox(),
        create.boundingBox(),
      ]);
      return (
        badges !== null &&
        button !== null &&
        badges.x + badges.width <= button.x &&
        badges.y < button.y + button.height &&
        button.y < badges.y + badges.height
      );
    })
    .toBe(true);
  const desktopCount = await visibleBadges.count();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(options).toHaveCount(6);
  await expect.poll(() => visibleBadges.count()).toBeLessThan(desktopCount);

  const overflow = selected.getByRole("button", {
    name: /^\+\d+ more selected stocks$/,
  });
  await expect(overflow).toBeVisible();
  await expect
    .poll(async () => {
      const count = await visibleBadges.count();
      return (await overflow.textContent()) === `+${12 - count} more`;
    })
    .toBe(true);
  const mobileCount = await visibleBadges.count();
  expect(await firstBadgeLeft()).toBe(initialLeft);

  const badgePositions = await selected
    .getByRole("listitem")
    .evaluateAll((items) =>
      items.map((item) => {
        const { top, bottom } = item.getBoundingClientRect();
        return { top, bottom };
      }),
    );
  expect(
    Math.max(...badgePositions.map((position) => position.top)),
  ).toBeLessThan(
    Math.min(...badgePositions.map((position) => position.bottom)),
  );

  await overflow.press("Enter");
  const hidden = page.getByRole("menu", { name: /more selected stocks/ });
  await expect
    .poll(async () => {
      const count = await hidden.getByRole("menuitem").count();
      return page
        .getByRole("menu", {
          name: `+${count} more selected stocks`,
          exact: true,
        })
        .count();
    })
    .toBe(1);
  await hidden
    .getByRole("menuitem", { name: "Remove Walmart Inc. Common Stock (WMT)" })
    .press("Enter");
  await expect(hidden).toBeVisible();
  await expect(
    hidden.getByRole("menuitem", {
      name: "Remove Walmart Inc. Common Stock (WMT)",
    }),
  ).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(hidden).toHaveCount(0);
  await expect(overflow).toBeFocused();
  expect(await firstBadgeLeft()).toBe(initialLeft);

  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(walmart).not.toBeChecked();
  await expect.poll(buttonFillsRow).toBe(false);
  await expect.poll(() => visibleBadges.count()).toBeGreaterThan(mobileCount);
  await expect(
    page.getByRole("checkbox", { checked: true }).and(options),
  ).toHaveCount(11);
});

test("the hidden-stock menu fades the removed row as it shrinks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await createVerifiedAccount(page, newEmailAccount());

  const options = page
    .getByRole("list", { name: "Stock search results" })
    .getByRole("checkbox");
  await expect(options).toHaveCount(12);
  for (const option of (await options.all()).slice(0, 7)) await option.check();
  await page
    .getByRole("checkbox", { name: "WMT Walmart Inc. Common Stock" })
    .check();

  await page.setViewportSize({ width: 390, height: 1000 });
  await page.getByRole("button", { name: /more selected stocks/ }).click();
  const menu = page.getByRole("menu", { name: /more selected stocks/ });
  const remove = menu.getByRole("menuitem", {
    name: "Remove Walmart Inc. Common Stock (WMT)",
  });
  await expect(remove).toBeVisible();

  const start = await menu.evaluate((element) => {
    const readHeight = () =>
      Number.parseFloat(getComputedStyle(element).height);
    const frames: { height: number; opacity: number; text: string }[] = [];
    const observer = new ResizeObserver(() => {
      const row = element.querySelector(":scope > [inert]");
      frames.push({
        height: readHeight(),
        opacity: row ? Number(getComputedStyle(row).opacity) : 0,
        text: row?.textContent ?? "",
      });
      element.setAttribute("data-test-frames", JSON.stringify(frames));
    });
    observer.observe(element);
    element.addEventListener(
      "stop-height-observer",
      () => observer.disconnect(),
      {
        once: true,
      },
    );
    return readHeight();
  });
  await remove.click();
  await expect(menu).toBeVisible();
  await expect(remove).toHaveCount(0);
  await expect(menu.locator(":scope > [inert]")).toHaveCount(0);

  const { end, frames } = await menu.evaluate((element) => {
    element.dispatchEvent(new Event("stop-height-observer"));
    return {
      end: Number.parseFloat(getComputedStyle(element).height),
      frames: JSON.parse(element.getAttribute("data-test-frames") ?? "[]") as {
        height: number;
        opacity: number;
        text: string;
      }[],
    };
  });
  expect(end).toBeLessThan(start);
  expect(
    frames.some(
      ({ height, opacity, text }) =>
        text.includes("WMT") &&
        height < start &&
        height > end &&
        opacity > 0 &&
        opacity < 1,
    ),
  ).toBe(true);
});
