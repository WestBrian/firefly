export const MAX_PORTFOLIO_NAME_LENGTH = 80;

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

export type StockSymbol = (typeof starterStocks)[number]["symbol"];

export function findStarterStock(symbol: string) {
  return starterStocks.find((stock) => stock.symbol === symbol);
}
