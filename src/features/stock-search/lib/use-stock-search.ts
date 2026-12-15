import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { starterStocks } from "../constants";
import type { Stock } from "../types";

const PAGE_SIZE = 12;

export function useStockSearch(term: string) {
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [prepareFailed, setPrepareFailed] = useState(false);
  const prepare = useMutation(api.stockSync.prepare);

  useEffect(() => {
    void prepare({}).catch(() => setPrepareFailed(true));
  }, [prepare]);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedTerm(term), 150);
    return () => clearTimeout(timeout);
  }, [term]);

  const ready = term !== "" && term === debouncedTerm;
  const catalog = useQuery(api.stocks.catalog, ready ? {} : "skip");
  const isTicker = /^[a-z0-9][a-z0-9./-]*$/i.test(term);
  const tickers = usePaginatedQuery(
    api.stocks.search,
    ready && isTicker ? { term, source: "ticker" } : "skip",
    { initialNumItems: PAGE_SIZE },
  );
  const names = usePaginatedQuery(
    api.stocks.search,
    ready ? { term, source: "company" } : "skip",
    { initialNumItems: PAGE_SIZE },
  );

  const loading =
    !ready ||
    names.status === "LoadingFirstPage" ||
    (isTicker && tickers.status === "LoadingFirstPage");
  const status = prepareFailed && catalog !== "ready" ? "unavailable" : catalog;
  const symbol = term.toUpperCase();
  const starters = starterStocks.filter(
    (stock) =>
      stock.symbol.startsWith(symbol) ||
      stock.name.toUpperCase().includes(symbol),
  );
  const unique = new Map<string, Stock>(
    starters.map((stock) => [stock.symbol, stock]),
  );
  const count = Math.max(tickers.results.length, names.results.length);
  for (let i = 0; i < count; i++) {
    const ticker = tickers.results[i];
    const company = names.results[i];
    if (ticker) unique.set(ticker.symbol, ticker);
    if (company) unique.set(company.symbol, company);
  }
  const exact = unique.get(symbol);
  if (exact) unique.delete(symbol);

  return {
    stocks: loading ? [] : [...(exact ? [exact] : []), ...unique.values()],
    status: loading ? "loading" : (status ?? "loading"),
    hasMore:
      !loading &&
      (tickers.status === "CanLoadMore" || names.status === "CanLoadMore"),
    isLoadingMore:
      tickers.status === "LoadingMore" || names.status === "LoadingMore",
    loadMore: () => {
      tickers.loadMore(PAGE_SIZE);
      names.loadMore(PAGE_SIZE);
    },
  };
}
