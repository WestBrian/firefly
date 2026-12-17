import { chromium, expect } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { expectSignIn } from "../../../tests/e2e/fixtures/auth";

export default async function doctor() {
  const { E2E_APP_URL: appUrl, NEXT_PUBLIC_CONVEX_URL: convexUrl } =
    process.env;
  if (!appUrl || !convexUrl) {
    throw new Error("Start verification with npm run test:e2e.");
  }

  const client = new ConvexHttpClient(convexUrl);
  const isAuthenticated = makeFunctionReference<
    "query",
    Record<string, never>,
    boolean
  >("auth:isAuthenticated");
  expect(await client.query(isAuthenticated, {})).toBe(false);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL: appUrl });
    const response = await page.goto("/dashboard");
    expect(response?.ok()).toBe(true);
    await expectSignIn(page);
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeEnabled();
    console.log(
      `Firefly doctor passed for ${appUrl} with Convex at ${convexUrl}`,
    );
  } finally {
    await browser.close();
  }
}
