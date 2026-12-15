import { z } from "zod";

export const portfolioErrorData = z.discriminatedUnion("code", [
  z.object({ code: z.literal("UNAUTHENTICATED") }),
  z.object({
    code: z.literal("INVALID_PORTFOLIO_NAME"),
    maxLength: z.number().int().positive(),
  }),
  z.object({ code: z.literal("PORTFOLIO_STOCK_REQUIRED") }),
  z.object({ code: z.literal("INVALID_PORTFOLIO_STOCK") }),
]);

export type PortfolioErrorData = z.infer<typeof portfolioErrorData>;
