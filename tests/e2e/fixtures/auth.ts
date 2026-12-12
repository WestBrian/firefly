import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { expect, type Page } from "@playwright/test";
import convexPackage from "convex/package.json";

const exec = promisify(execFile);
const convexCli = join(
  dirname(require.resolve("convex/package.json")),
  convexPackage.bin.convex,
);
export const passkeyButton = "Continue with passkey";

export function newEmailAccount() {
  return {
    email: `firefly-${randomUUID()}@example.test`,
    password: `Firefly-${randomUUID()}`,
  };
}

type EmailAccount = ReturnType<typeof newEmailAccount>;

export async function expectDashboard(page: Page) {
  await expect(page).toHaveURL("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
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

export async function emailLink({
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

export async function createVerifiedAccount(page: Page, account: EmailAccount) {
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
