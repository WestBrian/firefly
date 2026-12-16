import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const stockFields = v.object({ symbol: v.string(), name: v.string() });

export default defineSchema({
  stockSync: defineTable({
    latestVersion: v.number(),
    activeVersion: v.optional(v.number()),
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
    stocks: v.array(stockFields),
  }).index("by_ownerId", ["ownerId"]),
});
