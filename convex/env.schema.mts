import { v } from "convex/values";

export const convexEnvSchema = {
  SITE_URL: v.string(),
  RESEND_KEY: v.string(),
  SENDER_EMAIL: v.string(),
  SENDER_NAME: v.string(),
  PASSKEY_RP_ID: v.optional(v.string()),
  PASSKEY_ORIGIN: v.optional(v.string()),
};
