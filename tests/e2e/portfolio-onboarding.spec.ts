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

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the onboarding card appears only after loading and animates with reduced motion set to ${reducedMotion}`, async ({
    firstPortfolioPage: page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    const release = await holdPortfolioLoading(page);
    await page.reload();

    const main = page.getByRole("main");
    const card = main.locator('[data-slot="card"]');
    await expect(main).toBeEmpty();
    const mounted = await main.evaluateHandle((element) => ({
      styles: new Promise<{ opacity: string; transform: string }>((resolve) => {
        const observer = new MutationObserver(() => {
          const card = element.querySelector<HTMLElement>('[data-slot="card"]');
          if (!card) return;
          observer.disconnect();
          resolve({
            opacity: card.style.opacity,
            transform: card.style.transform,
          });
        });
        observer.observe(element, { childList: true, subtree: true });
      }),
    }));

    release();
    await expect(
      page.getByRole("heading", { name: "Create your first portfolio" }),
    ).toBeVisible();
    expect(await mounted.evaluate(({ styles }) => styles)).toEqual({
      opacity: "0",
      transform: reducedMotion === "reduce" ? "none" : "translateY(12px)",
    });
    await expect(card).toHaveCSS("opacity", "1");
    await expect(card).toHaveCSS("transform", "none");
  });
}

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
  const release = await holdPortfolioLoading(page);
  await page.reload();
  await expect(page.getByRole("main")).toBeEmpty();
  release();
  await expectSavedPortfolio(page, "Long-term portfolio", microsoft);
  await expect(
    page.getByRole("main").locator('[data-slot="card"]'),
  ).toHaveCount(0);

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
