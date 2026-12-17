import { test as base } from "@playwright/test";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../../../convex/_generated/api";
import { newEmailAccount, readEmailLink } from "../../fixtures/email";

export const test = base.extend<{
  convex: ConvexHttpClient;
  signedInConvex: ConvexHttpClient;
}>({
  convex: async ({}, run) => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!url) throw new Error("Run the suite with npm run test:e2e.");
    await run(new ConvexHttpClient(url));
  },

  signedInConvex: async ({ convex }, run) => {
    const origin = process.env.E2E_APP_URL;
    if (!origin) throw new Error("Run the suite with npm run test:e2e.");

    const account = newEmailAccount();
    const signUp = await convex.mutation(
      api.auth.signUpWithEmailPassword,
      account,
    );
    if (!signUp.success) throw new Error("Could not create a test account.");

    const link = await readEmailLink({
      origin,
      to: account.email,
      path: "/validate-email",
    });
    const emailCode = new URL(link).searchParams.get("code");
    if (!emailCode) throw new Error("Test verification email has no code.");

    const session = await convex.mutation(
      api.auth.completeSignUpWithEmailPassword,
      {
        emailCode,
        browserSecret: signUp.browserSecret,
      },
    );
    if (session.status !== "complete") {
      throw new Error("Could not verify the test account.");
    }

    const signedInClient = new ConvexHttpClient(convex.url);
    signedInClient.setAuth(session.tokens.accessToken);
    await run(signedInClient);
  },
});
