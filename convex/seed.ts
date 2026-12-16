import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password";
import { ConvexError, v } from "convex/values";
import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { isLocalDeployment } from "./deployment";
import { AGENT_TEST_USER } from "../src/shared/lib/agent-test-user";

export const ensureTestUser = internalMutation({
  args: {},
  returns: v.object({
    userId: v.id("users"),
    email: v.string(),
    created: v.boolean(),
    emailAttached: v.boolean(),
  }),
  handler: async (ctx) => {
    if (!isLocalDeployment) {
      throw new ConvexError({ code: "LOCAL_TEST_USER_ONLY" });
    }

    const lookup = await ctx.runMutation(
      components.authEmail.verifiedEmails.lookupEmail,
      { email: AGENT_TEST_USER.email },
    );
    if (!lookup.success && lookup.userError.error === "RATE_LIMITED") {
      throw new ConvexError({
        code: "RATE_LIMITED",
        retryAfterMs: lookup.userError.retryAfterMs,
      });
    }

    let created = false;
    let userId: Id<"users">;
    if (lookup.success) {
      const existingId = ctx.db.normalizeId("users", lookup.userId);
      const existing =
        existingId === null ? null : await ctx.db.get("users", existingId);
      if (existing === null) {
        await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, {
          userId: lookup.userId,
        });
        userId = await ctx.db.insert("users", {});
        await ctx.runMutation(components.auth.public.markUserIdCreated, {
          userId,
        });
        created = true;
      } else {
        userId = existing._id;
      }
    } else {
      userId = await ctx.db.insert("users", {});
      await ctx.runMutation(components.auth.public.markUserIdCreated, {
        userId,
      });
      created = true;
    }

    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      {
        userId,
        password: AGENT_TEST_USER.password,
        minimumLength: DEFAULT_MIN_PASSWORD_LENGTH,
      },
    );
    if (!result.success) {
      throw new ConvexError({
        code: "PASSWORD_REJECTED",
        reason: result.userError.error,
      });
    }

    const emails = await ctx.runQuery(
      components.authEmail.verifiedEmails.getEmails,
      { userId },
    );
    return {
      userId,
      email: AGENT_TEST_USER.email,
      created,
      emailAttached: emails.some(
        ({ email, isPrimary }) => isPrimary && email === AGENT_TEST_USER.email,
      ),
    };
  },
});
