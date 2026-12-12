import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { expect, test, type Page } from "@playwright/test";
import convexPackage from "convex/package.json";

const exec = promisify(execFile);
const convexCli = join(
  dirname(require.resolve("convex/package.json")),
  convexPackage.bin.convex,
);
const passkeyButton = "Continue with passkey";
const invalidCredentials = "The email address or password is incorrect.";

function newEmailAccount() {
  return {
    email: `firefly-${randomUUID()}@example.test`,
    password: `Firefly-${randomUUID()}`,
  };
}

type EmailAccount = ReturnType<typeof newEmailAccount>;

async function expectDashboard(page: Page) {
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
}

async function expectSignIn(page: Page) {
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: passkeyButton, exact: true }),
  ).toBeVisible();
}

async function signOut(page: Page) {
  const button = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(button).toBeEnabled();
  await button.click();
  await expectSignIn(page);
}

async function submitPasskey(page: Page, username: string) {
  const button = page.getByRole("button", {
    name: passkeyButton,
    exact: true,
  });
  await button.click();
  await page.getByLabel("Username", { exact: true }).fill(username);
  await button.click();
}

async function submitEmailSignIn(page: Page, account: EmailAccount) {
  await page.getByLabel("Email address", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

async function emailLink({
  page,
  to,
  path,
}: {
  page: Page;
  to: string;
  path: "/validate-email" | "/reset-password";
}) {
  const project = process.env.E2E_PROJECT_DIR;
  if (!project) throw new Error("Run the suite with npm run test:e2e.");

  const origin = new URL(page.url()).origin;
  let link = "";
  await expect
    .poll(
      async () => {
        const { stdout } = await exec(
          process.execPath,
          [
            convexCli,
            "run",
            "--component",
            "resend",
            "lib:latest",
            JSON.stringify({ to }),
          ],
          { cwd: project, timeout: 5_000 },
        );
        const message: unknown = stdout ? JSON.parse(stdout) : null;
        const candidates =
          typeof message === "string"
            ? (message.match(/https?:\/\/\S+/g) ?? [])
            : [];
        link =
          candidates
            .map((candidate) => new URL(candidate))
            .find(
              (url) =>
                url.origin === origin &&
                url.pathname === path &&
                url.searchParams.get("code"),
            )?.href ?? "";
        return Boolean(link);
      },
      { message: `Expected an email with a ${path} link` },
    )
    .toBe(true);
  return link;
}

async function createVerifiedAccount(page: Page, account: EmailAccount) {
  await page.goto("/");
  const createAccount = page.getByRole("button", {
    name: "Create account",
    exact: true,
  });
  await createAccount.click();
  const form = page.locator("form").filter({ has: createAccount });
  await form.getByLabel("Email address", { exact: true }).fill(account.email);
  await form.getByLabel("Password", { exact: true }).fill(account.password);
  await form
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByText("Check your inbox", { exact: true }),
  ).toBeVisible();

  await page.goto(
    await emailLink({ page, to: account.email, path: "/validate-email" }),
  );
  await expectDashboard(page);
}

test("passkey registration and sign-in protect the dashboard across sessions", async ({
  context,
  page,
}) => {
  await context.credentials.install();
  await context.addInitScript(function disablePasskeyAutofill() {
    PublicKeyCredential.isConditionalMediationAvailable = async () => false;
  });
  const username = `firefly-${randomUUID().slice(0, 8)}`;

  await page.goto("/dashboard");
  await expectSignIn(page);

  await submitPasskey(page, username);
  await expectDashboard(page);
  await expect(
    page.getByLabel("Portfolio name", { exact: true }),
  ).toBeVisible();
  const rpId = new URL(page.url()).hostname;
  const [registered] = await context.credentials.get({ rpId });
  if (!registered)
    throw new Error("The authenticator did not create a passkey.");
  await page.reload();
  await expectDashboard(page);

  await signOut(page);
  await submitPasskey(page, username);
  await expectDashboard(page);
  const credentials = await context.credentials.get({ rpId });
  expect(credentials.map(({ id }) => id)).toEqual([registered.id]);
  expect(credentials[0].signCount).toBeGreaterThan(registered.signCount);
  await signOut(page);
  await page.goto("/dashboard");
  await expectSignIn(page);
});

test("email verification enables sign-in with the right password", async ({
  page,
}) => {
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);
  await signOut(page);

  await submitEmailSignIn(page, {
    email: account.email,
    password: `Wrong-${randomUUID()}`,
  });
  await expect(
    page.getByText(invalidCredentials, { exact: true }),
  ).toBeVisible();
  await expectSignIn(page);

  await submitEmailSignIn(page, account);
  await expectDashboard(page);
});

test("first sign-in requires a named portfolio with at least one stock", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);

  const name = page.getByLabel("Portfolio name", { exact: true });
  const search = page.getByLabel("Search stocks", { exact: true });
  const create = page.getByRole("button", {
    name: "Create portfolio",
    exact: true,
  });

  await expect(create).toBeDisabled();
  await name.fill("  Long-term portfolio  ");
  await expect(create).toBeDisabled();
  await search.fill("Apple");
  const createTop = () =>
    create.evaluate((button) => button.getBoundingClientRect().top + scrollY);
  const beforeSelection = await createTop();
  const appleStock = page.getByRole("checkbox", { name: "AAPL Apple" });
  const appleIconPath = page
    .locator("label")
    .filter({ has: appleStock })
    .locator("svg path")
    .first();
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
  await name.fill("   ");
  await expect(create).toBeDisabled();
  await name.fill("  Long-term portfolio  ");
  await expect(create).toBeEnabled();

  await search.fill("MSFT");
  await page.getByRole("checkbox", { name: "MSFT Microsoft" }).check();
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
  await page.getByRole("checkbox", { name: "MSFT Microsoft" }).check();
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

  await signOut(page);
  await createVerifiedAccount(page, newEmailAccount());
  await expect(name).toBeVisible();
  await expect(portfolio).toHaveCount(0);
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
  const search = page.getByLabel("Search stocks", { exact: true });
  const walmart = page.getByRole("checkbox", { name: "WMT Walmart" });
  await expect(options).toHaveCount(6);
  await expect(walmart).toHaveCount(0);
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
  await expect(hidden.getByRole("menuitem")).toHaveCount(12 - mobileCount);
  await hidden
    .getByRole("menuitem", { name: "Remove Walmart (WMT)" })
    .press("Enter");
  await expect(hidden).toBeVisible();
  await expect(
    hidden.getByRole("menuitem", { name: "Remove Walmart (WMT)" }),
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
  await page.getByRole("checkbox", { name: "WMT Walmart" }).check();

  await page.setViewportSize({ width: 390, height: 1000 });
  await page.getByRole("button", { name: /more selected stocks/ }).click();
  const menu = page.getByRole("menu", { name: /more selected stocks/ });
  const remove = menu.getByRole("menuitem", {
    name: "Remove Walmart (WMT)",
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

test("password reset requires the requesting browser and replaces the old password", async ({
  browser,
  page,
}) => {
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);
  await signOut(page);

  await page.getByRole("button", { name: "Forgot password?" }).click();
  const sendResetLink = page.getByRole("button", {
    name: "Send reset link",
    exact: true,
  });
  await page
    .locator("form")
    .filter({ has: sendResetLink })
    .getByLabel("Email address", { exact: true })
    .fill(account.email);
  await sendResetLink.click();
  await expect(
    page.getByText("Check your inbox", { exact: true }),
  ).toBeVisible();

  const link = await emailLink({
    page,
    to: account.email,
    path: "/reset-password",
  });
  const otherBrowser = await browser.newContext();
  try {
    const otherPage = await otherBrowser.newPage();
    await otherPage.goto(link);
    await expect(
      otherPage.getByText(
        "Open the link in the browser where you requested it.",
        {
          exact: true,
        },
      ),
    ).toBeVisible();
    await expect(
      otherPage.getByRole("button", { name: "Reset password", exact: true }),
    ).toHaveCount(0);
  } finally {
    await otherBrowser.close();
  }

  await page.goto(link);
  const newPassword = `Reset-${randomUUID()}`;
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expectDashboard(page);
  await signOut(page);

  await submitEmailSignIn(page, account);
  await expect(
    page.getByText(invalidCredentials, { exact: true }),
  ).toBeVisible();
  await expectSignIn(page);

  await submitEmailSignIn(page, { ...account, password: newPassword });
  await expectDashboard(page);
});
