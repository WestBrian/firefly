import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const stockFields = v.object({ symbol: v.string(), name: v.string() });

export default defineSchema({
  stockSync: defineTable({
    latestVersion: v.number(),
    latestSearchTextVersion: v.optional(v.number()),
    activeVersion: v.optional(v.number()),
    activeSearchTextVersion: v.optional(v.number()),
    refresh: v.union(
      v.object({ status: v.literal("running") }),
      v.object({ status: v.literal("complete") }),
      v.object({ status: v.literal("failed"), retryAfter: v.number() }),
    ),
  }),
  stocks: defineTable({
    ...stockFields.fields,
    version: v.number(),
    searchText: v.string(),
  })
    .index("by_version_and_symbol", ["version", "symbol"])
    .searchIndex("search_stocks", {
      searchField: "searchText",
      filterFields: ["version"],
    }),
  users: defineTable({}),
  portfolios: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    stocks: v.optional(v.array(stockFields)),
    symbols: v.array(v.string()),
  }).index("by_ownerId", ["ownerId"]),
});
