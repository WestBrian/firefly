import { starterStocks } from "../constants";

export function findStarterStock(symbol: string) {
  return starterStocks.find((stock) => stock.symbol === symbol);
}
