import { ConvexError } from "convex/values";
import type { ZodType } from "zod";

export function parseConvexError<Data>(error: unknown, schema: ZodType<Data>) {
  if (!(error instanceof ConvexError)) return undefined;

  return schema.safeParse(error.data).data;
}
