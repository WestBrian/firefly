import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({}),
  seedAccounts: defineTable({
    key: v.literal("agentTestUser"),
    userId: v.id("users"),
  }).index("by_key", ["key"]),
});
