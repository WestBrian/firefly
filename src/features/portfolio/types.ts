import type { starterStocks } from "./constants";

export type Stock = (typeof starterStocks)[number];
export type StockSymbol = Stock["symbol"];
