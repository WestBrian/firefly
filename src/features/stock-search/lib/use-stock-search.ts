import { usePaginatedQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../../../convex/_generated/api";

const PAGE_SIZE = 12;

export function useStockSearch(term: string) {
  const [debouncedTerm, setDebouncedTerm] = useState("");

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedTerm(term), 150);
    return () => clearTimeout(timeout);
  }, [term]);

  const { results, status, loadMore } = usePaginatedQuery(
    api.stocks.search,
    term && term === debouncedTerm ? { term } : "skip",
    { initialNumItems: PAGE_SIZE },
  );

  return {
    stocks: results,
    isLoading: status === "LoadingFirstPage",
    hasMore: status === "CanLoadMore",
    isLoadingMore: status === "LoadingMore",
    loadMore: () => loadMore(PAGE_SIZE),
  };
}
