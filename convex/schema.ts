import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({}),
  portfolios: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    symbols: v.array(v.string()),
  }).index("by_ownerId", ["ownerId"]),
});
