import { parseConvexError } from "@/shared/lib/parse-convex-error";
import { portfolioErrorData } from "./portfolio-error-data";

export function portfolioErrorMessage(error: unknown) {
  const data = parseConvexError(error, portfolioErrorData);

  switch (data?.code) {
    case "UNAUTHENTICATED":
      return "Sign in to create a portfolio.";
    case "INVALID_PORTFOLIO_NAME":
      return `Use ${data.maxLength} characters or fewer for the portfolio name.`;
    case "PORTFOLIO_STOCK_REQUIRED":
      return "Select at least one stock.";
    case "INVALID_PORTFOLIO_STOCK":
      return "Select stocks from the starter catalog.";
    default:
      return "Couldn’t create your portfolio. Please try again.";
  }
}
