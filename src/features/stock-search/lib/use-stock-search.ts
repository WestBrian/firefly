import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";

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

  const catalog = useQuery(api.stocks.catalog, term ? {} : "skip");
  const ready = catalog === "ready" && term !== "" && term === debouncedTerm;
  const { results, status, loadMore } = usePaginatedQuery(
    api.stocks.search,
    ready ? { term } : "skip",
    { initialNumItems: PAGE_SIZE },
  );

  const unavailable =
    catalog === "unavailable" || (prepareFailed && catalog !== "ready");
  return {
    stocks: results,
    status: unavailable
      ? "unavailable"
      : !ready || status === "LoadingFirstPage"
        ? "loading"
        : "ready",
    hasMore: status === "CanLoadMore",
    isLoadingMore: status === "LoadingMore",
    loadMore: () => loadMore(PAGE_SIZE),
  };
}
