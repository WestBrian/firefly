import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const stockFields = v.object({ symbol: v.string(), name: v.string() });

export default defineSchema({
  stockRefresh: defineTable({ pending: v.boolean(), nextAttempt: v.number() }),
  stockPages: defineTable({
    stocks: v.array(stockFields),
    firstSymbol: v.string(),
  }).index("by_firstSymbol", ["firstSymbol"]),
  users: defineTable({}),
  portfolios: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    stocks: v.optional(v.array(stockFields)),
    symbols: v.array(v.string()),
  }).index("by_ownerId", ["ownerId"]),
});
