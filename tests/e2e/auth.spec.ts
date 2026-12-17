import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  createVerifiedAccount,
  emailLink,
  expectDashboard,
  expectSignIn,
  newEmailAccount,
  passkeyButton,
  signOut,
  submitEmailSignIn,
} from "./fixtures/auth";
import { expectSavedPortfolio, portfolioForm } from "./fixtures/portfolio";
import { stockPicker } from "./fixtures/stock-picker";

const invalidCredentials = "The email address or password is incorrect.";
const apple = {
  label: "AAPL Apple Inc. Common Stock",
  symbol: "AAPL",
  name: "Apple Inc. Common Stock",
};

async function submitPasskey(page: Page, username: string) {
  await page.getByRole("button", { name: passkeyButton, exact: true }).click();
  const form = page.getByRole("form", { name: passkeyButton });
  await form.getByLabel("Username", { exact: true }).fill(username);
  await form.getByRole("button", { name: passkeyButton, exact: true }).click();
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
  const portfolioName = `Passkey portfolio ${randomUUID().slice(0, 8)}`;

  await page.goto("/dashboard");
  await expectSignIn(page);

  await submitPasskey(page, username);
  await expectDashboard(page);
  const form = portfolioForm(page);
  await form.name.fill(portfolioName);
  await stockPicker(page).option(apple.label).check();
  await form.create.click();
  await expectSavedPortfolio(page, portfolioName, apple);
  await page.reload();
  await expectSavedPortfolio(page, portfolioName, apple);

  await signOut(page);
  await submitPasskey(page, username);
  await expectDashboard(page);
  await expectSavedPortfolio(page, portfolioName, apple);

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

test("password reset requires the requesting browser and replaces the old password", async ({
  browser,
  page,
}) => {
  const account = newEmailAccount();
  await createVerifiedAccount(page, account);
  await signOut(page);

  await page.getByRole("button", { name: "Forgot password?" }).click();
  const resetRequest = page.getByRole("form", {
    name: "Request a password reset",
  });
  await resetRequest
    .getByLabel("Email address", { exact: true })
    .fill(account.email);
  await resetRequest
    .getByRole("button", { name: "Send reset link", exact: true })
    .click();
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
  const resetPassword = page.getByRole("form", { name: "Reset password" });
  await resetPassword.getByLabel("Password", { exact: true }).fill(newPassword);
  await resetPassword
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
