import { IconSearch } from "@tabler/icons-react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Field, FieldLabel, FieldSet } from "@/shared/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/components/ui/input-group";
import { cn } from "@/shared/lib/utils";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedStocks } from "../constants";
import { useStockSearch } from "../lib/use-stock-search";
import type { Stock } from "../types";
import { StockGridSkeleton } from "./stock-grid-skeleton";
import { StockIdentity } from "./stock-identity";

function updateScrollFades(list: HTMLUListElement) {
  const remaining = list.scrollHeight - list.clientHeight - list.scrollTop;
  list.toggleAttribute("data-scroll-up", list.scrollTop > 1);
  list.toggleAttribute("data-scroll-down", remaining > 1);
  return remaining;
}

function StockSelectionIcon({ selected }: { selected: boolean }) {
  const reducedMotion = useReducedMotion();
  const transition = {
    duration: reducedMotion ? 0 : 0.18,
    ease: [0.23, 1, 0.32, 1],
  } as const;

  return (
    <svg
      aria-hidden="true"
      className={cn("size-4 shrink-0", {
        "text-foreground": selected,
        "text-muted-foreground": !selected,
      })}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <motion.path
        initial={false}
        animate={{
          d: selected ? "M 5 12 L 10 17 L 20 7" : "M 5 12 L 12 12 L 19 12",
        }}
        transition={transition}
      />
      <motion.path
        initial={false}
        animate={{
          d: selected ? "M 10 17 L 10 17" : "M 12 5 L 12 19",
          opacity: selected ? 0 : 1,
        }}
        transition={transition}
      />
    </svg>
  );
}

export function StockPicker({
  selectedStocks,
  onToggleStock,
  disabled,
  required,
  className,
}: {
  selectedStocks: readonly Stock[];
  onToggleStock: (stock: Stock) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  const searchId = useId();
  const stockRequirementId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLUListElement>(null);
  const loadMoreRef = useRef<HTMLButtonElement>(null);
  const [search, setSearch] = useState("");
  const searchTerm = search.trim();
  const { stocks, status, hasMore, loadMore, isLoadingMore } =
    useStockSearch(searchTerm);
  const matchingStocks = searchTerm ? stocks : suggestedStocks;
  const showMore = Boolean(searchTerm) && (hasMore || isLoadingMore);

  useLayoutEffect(() => {
    const list = resultsRef.current;
    if (!list) return;
    const measure = () => updateScrollFades(list);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [searchTerm, matchingStocks.length, showMore]);

  return (
    <FieldSet
      aria-label="Stocks"
      aria-describedby={required ? stockRequirementId : undefined}
      className={cn("min-w-0", className)}
      disabled={disabled}
    >
      {required && (
        <span id={stockRequirementId} className="sr-only">
          Select at least one stock.
        </span>
      )}
      <Field>
        <FieldLabel htmlFor={searchId}>Choose stocks</FieldLabel>
        <InputGroup className="h-10">
          <InputGroupInput
            id={searchId}
            type="search"
            ref={searchRef}
            placeholder="Search by company or ticker"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" && matchingStocks.length > 0) {
                event.preventDefault();
                resultsRef.current?.querySelector("input")?.focus();
              }
              if (event.key === "Enter") event.preventDefault();
            }}
          />
          <InputGroupAddon>
            <IconSearch aria-hidden="true" />
          </InputGroupAddon>
        </InputGroup>
      </Field>
      <div className="relative flex h-77 min-w-0 flex-col lg:h-51">
        {matchingStocks.length > 0 || showMore ? (
          <ul
            key={searchTerm}
            aria-label="Stock search results"
            ref={resultsRef}
            onScroll={(event) => {
              const remaining = updateScrollFades(event.currentTarget);
              if (
                remaining <= 48 &&
                hasMore &&
                !isLoadingMore &&
                document.activeElement !== loadMoreRef.current
              )
                loadMore();
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (
                event.target === loadMoreRef.current &&
                event.key === "ArrowUp"
              ) {
                event.preventDefault();
                Array.from(event.currentTarget.querySelectorAll("input"))
                  .at(-1)
                  ?.focus();
                return;
              }
              if (!(event.target instanceof HTMLInputElement)) return;
              if (event.key === "Enter") {
                event.preventDefault();
                event.target.click();
                return;
              }
              if (
                !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
                  event.key,
                )
              )
                return;

              const inputs = Array.from(
                event.currentTarget.querySelectorAll("input"),
              ).filter(
                (input) => searchTerm || input.getClientRects().length > 0,
              );
              const index = inputs.indexOf(event.target);
              if (index < 0) return;

              const columnCount = getComputedStyle(
                event.currentTarget,
              ).gridTemplateColumns.split(" ").length;
              const column = index % columnCount;
              let next = index;

              event.preventDefault();
              switch (event.key) {
                case "ArrowUp":
                  next = index - columnCount;
                  break;
                case "ArrowDown":
                  if (index - column + columnCount >= inputs.length) {
                    loadMoreRef.current?.focus();
                    return;
                  }
                  next = Math.min(index + columnCount, inputs.length - 1);
                  break;
                case "ArrowLeft":
                  if (column > 0) next = index - 1;
                  break;
                case "ArrowRight":
                  if (column + 1 < columnCount && index + 1 < inputs.length)
                    next = index + 1;
                  break;
              }

              if (next < 0) searchRef.current?.focus();
              else inputs[next]?.focus();
            }}
            className="peer grid min-h-0 flex-1 grid-cols-1 auto-rows-12 content-start gap-x-4 gap-y-1 overflow-y-auto overscroll-contain sm:grid-cols-2 lg:grid-cols-3"
          >
            {matchingStocks.map((stock, index) => {
              const selected = selectedStocks.some(
                (candidate) => candidate.symbol === stock.symbol,
              );
              return (
                <li
                  key={stock.symbol}
                  className={cn(
                    !searchTerm &&
                      index >= MOBILE_SUGGESTED_STOCK_LIMIT &&
                      "hidden sm:block",
                  )}
                >
                  <label
                    title={stock.name}
                    className="relative flex h-12 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 hover:bg-muted/60 has-checked:bg-muted has-checked:hover:bg-input has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring"
                  >
                    <input
                      type="checkbox"
                      aria-label={`${stock.symbol} ${stock.name}`}
                      checked={selected}
                      onChange={() => onToggleStock(stock)}
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                    <StockIdentity stock={stock} compact />
                    <StockSelectionIcon selected={selected} />
                  </label>
                </li>
              );
            })}
            {isLoadingMore ? (
              <li className="col-span-full">
                <span role="status" className="sr-only">
                  Loading more stocks…
                </span>
                <StockGridSkeleton singleRow />
              </li>
            ) : (
              showMore && (
                <li className="col-span-full flex items-center justify-center">
                  <Button
                    ref={loadMoreRef}
                    type="button"
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      resultsRef.current
                        ?.querySelectorAll("input")
                        [matchingStocks.length - 1]?.focus({
                          preventScroll: true,
                        });
                      loadMore();
                    }}
                  >
                    Load more stocks
                  </Button>
                </li>
              )
            )}
          </ul>
        ) : status === "loading" ? (
          <div role="status">
            <span className="sr-only">Searching stocks…</span>
            <StockGridSkeleton />
          </div>
        ) : (
          <p role="status" className="py-2 text-sm text-muted-foreground">
            {status === "unavailable"
              ? "Stock search is unavailable. Clear your search to see suggested stocks."
              : "No matching stocks. Try a ticker or the beginning of a company name."}
          </p>
        )}
        <div
          aria-hidden="true"
          data-slot="scroll-fade-top"
          className="pointer-events-none absolute inset-x-0 top-0 h-6 mask-b-from-0% mask-b-to-100% border-t border-border/80 bg-card/80 opacity-0 backdrop-blur-xs transition-opacity duration-150 peer-data-scroll-up:opacity-100 motion-reduce:transition-none"
        />
        <div
          aria-hidden="true"
          data-slot="scroll-fade-bottom"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-6 mask-t-from-0% mask-t-to-100% border-b border-border/80 bg-card/80 opacity-0 backdrop-blur-xs transition-opacity duration-150 peer-data-scroll-down:opacity-100 motion-reduce:transition-none"
        />
      </div>
    </FieldSet>
  );
}
