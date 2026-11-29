import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/email-password";
import { v } from "convex/values";
import { components } from "./_generated/api";
import { internalMutation, type MutationCtx } from "./_generated/server";

export const AGENT_TEST_USER = {
  key: "agentTestUser",
  email: "agent@firefly.test",
  password: "Firefly-agent-login-ok",
} as const;

async function createTestUser(ctx: MutationCtx) {
  const userId = await ctx.db.insert("users", {});
  await ctx.runMutation(components.auth.public.markUserIdCreated, { userId });
  await ctx.db.insert("seedAccounts", { key: AGENT_TEST_USER.key, userId });
  return userId;
}

export const ensureTestUser = internalMutation({
  args: {},
  returns: v.object({
    userId: v.id("users"),
    email: v.string(),
    password: v.string(),
    created: v.boolean(),
    emailAttached: v.boolean(),
  }),
  handler: async (ctx) => {
    const seeded = await ctx.db
      .query("seedAccounts")
      .withIndex("by_key", (q) => q.eq("key", AGENT_TEST_USER.key))
      .unique();
    const existing = seeded && (await ctx.db.get("users", seeded.userId));
    if (seeded && !existing) {
      await ctx.db.delete("seedAccounts", seeded._id);
      await ctx.runMutation(components.authEmail.verifiedEmails.deleteUser, {
        userId: seeded.userId,
      });
    }
    const created = !existing;
    const userId = existing ? existing._id : await createTestUser(ctx);

    const result = await ctx.runMutation(
      components.authPassword.public._internal_dangerous_setPassword,
      {
        userId,
        password: AGENT_TEST_USER.password,
        minimumLength: DEFAULT_MIN_PASSWORD_LENGTH,
      },
    );
    if (!result.success) {
      throw new Error(`Seed password rejected: ${result.userError.error}`);
    }

    const emails = await ctx.runQuery(
      components.authEmail.verifiedEmails.getEmails,
      { userId },
    );
    return {
      userId,
      email: AGENT_TEST_USER.email,
      password: AGENT_TEST_USER.password,
      created,
      emailAttached: emails.some(
        ({ email, isPrimary }) => isPrimary && email === AGENT_TEST_USER.email,
      ),
    };
  },
});
