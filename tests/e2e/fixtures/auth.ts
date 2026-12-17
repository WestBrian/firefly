import { expect, type Page } from "@playwright/test";
import {
  readEmailLink,
  type EmailAccount,
  type EmailLinkPath,
} from "../../fixtures/email";

export { newEmailAccount } from "../../fixtures/email";

export const passkeyButton = "Continue with passkey";

export async function expectDashboard(page: Page) {
  // The first auth redirect can wait for Next.js to compile the dashboard.
  await expect(page).toHaveURL("/dashboard", { timeout: 15_000 });
  await expect(
    page.getByRole("main").getByRole("heading", { level: 1 }),
  ).toBeVisible();
}

export async function expectSignIn(page: Page) {
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("button", { name: passkeyButton, exact: true }),
  ).toBeVisible();
}

export async function signOut(page: Page) {
  const button = page.getByRole("button", { name: "Sign out", exact: true });
  await expect(button).toBeEnabled();
  await button.click();
  await expectSignIn(page);
}

export async function submitEmailSignIn(page: Page, account: EmailAccount) {
  await page.getByLabel("Email address", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export function emailLink({
  page,
  to,
  path,
}: {
  page: Page;
  to: string;
  path: EmailLinkPath;
}) {
  return readEmailLink({ origin: new URL(page.url()).origin, to, path });
}

export async function createVerifiedAccount(page: Page, account: EmailAccount) {
  await page.goto("/");
  const createAccount = page.getByRole("button", {
    name: "Create account",
    exact: true,
  });
  await createAccount.click();
  const form = page.getByRole("form", { name: "Create account", exact: true });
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
