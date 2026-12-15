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

const invalidCredentials = "The email address or password is incorrect.";

async function submitPasskey(page: Page, username: string) {
  const button = page.getByRole("button", {
    name: passkeyButton,
    exact: true,
  });
  await button.click();
  await page.getByLabel("Username", { exact: true }).fill(username);
  await button.click();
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
    page.getByLabel("Portfolio name (optional)", { exact: true }),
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
