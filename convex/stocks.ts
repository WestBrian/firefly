import { getAuthUserId } from "@convex-dev/auth/server";
import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { v } from "convex/values";
import { query } from "./_generated/server";
import { stockFields } from "./schema";
import { getActiveVersion } from "./stockSync";

const empty = { page: [], isDone: true, continueCursor: "" };

export const search = query({
  args: { term: v.string(), paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(stockFields),
  handler: async (ctx, { term, paginationOpts }) => {
    if (!(await getAuthUserId(ctx))) return empty;
    const text = term.trim();
    if (!text || text.length > 96 || paginationOpts.numItems > 12) return empty;

    const version = await getActiveVersion(ctx);
    if (version === undefined) return empty;

    const result = await ctx.db
      .query("stocks")
      .withSearchIndex("search_stocks", (q) =>
        q.search("searchText", text).eq("version", version),
      )
      .paginate(paginationOpts);

    return {
      ...result,
      page: result.page.map(({ symbol, name }) => ({ symbol, name })),
    };
  },
});
