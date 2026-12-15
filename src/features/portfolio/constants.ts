export const DEFAULT_PORTFOLIO_NAME = "My First Portfolio";
export const MAX_PORTFOLIO_NAME_LENGTH = 80;
export const MAX_PORTFOLIO_STOCKS = 14;

export const starterStocks = [
  { symbol: "AAPL", name: "Apple" },
  { symbol: "AMZN", name: "Amazon" },
  { symbol: "COST", name: "Costco" },
  { symbol: "DIS", name: "Disney" },
  { symbol: "GOOGL", name: "Alphabet" },
  { symbol: "JPM", name: "JPMorgan Chase" },
  { symbol: "KO", name: "Coca-Cola" },
  { symbol: "META", name: "Meta Platforms" },
  { symbol: "MSFT", name: "Microsoft" },
  { symbol: "NFLX", name: "Netflix" },
  { symbol: "NVDA", name: "NVIDIA" },
  { symbol: "TSLA", name: "Tesla" },
  { symbol: "V", name: "Visa" },
  { symbol: "WMT", name: "Walmart" },
] as const;

const suggestedSymbols = new Set([
  "AAPL",
  "AMZN",
  "COST",
  "DIS",
  "GOOGL",
  "KO",
  "META",
  "MSFT",
  "NFLX",
  "NVDA",
  "TSLA",
  "WMT",
]);
export const suggestedStocks = starterStocks.filter(({ symbol }) =>
  suggestedSymbols.has(symbol),
);

export const MOBILE_SUGGESTED_STOCK_LIMIT = 6;
