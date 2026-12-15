import { IconSearch } from "@tabler/icons-react";
import { useMutation, useQuery } from "convex/react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { Field, FieldLabel, FieldSet } from "@/shared/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/components/ui/input-group";
import { cn } from "@/shared/lib/utils";
import { api } from "../../../../convex/_generated/api";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedStocks } from "../constants";
import type { Stock } from "../types";
import { StockIdentity } from "./stock-identity";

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
  const resultsRef = useRef<HTMLUListElement>(null);
  const [search, setSearch] = useState("");
  const [debouncedTerm, setDebouncedTerm] = useState("");
  const [prepareFailed, setPrepareFailed] = useState(false);
  const prepareCatalog = useMutation(api.stockSync.prepare);
  const searchTerm = search.trim();
  const queryReady = searchTerm !== "" && searchTerm === debouncedTerm;
  const result = useQuery(
    api.stocks.search,
    queryReady ? { term: searchTerm } : "skip",
  );

  useEffect(() => {
    void prepareCatalog({}).catch(() => setPrepareFailed(true));
  }, [prepareCatalog]);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedTerm(searchTerm), 150);
    return () => clearTimeout(timeout);
  }, [searchTerm]);

  const matchingStocks = searchTerm ? (result?.stocks ?? []) : suggestedStocks;
  const status =
    prepareFailed && result?.status !== "ready"
      ? "unavailable"
      : (result?.status ?? "loading");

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
            placeholder="Search by company or ticker"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              resultsRef.current?.scrollTo(0, 0);
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "ArrowDown" && searchTerm) {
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
      <div className="flex h-77 min-w-0 flex-col lg:h-51">
        {queryReady && status !== "ready" && (
          <p role="status" className="py-2 text-sm text-muted-foreground">
            {status === "loading"
              ? "Searching stocks…"
              : "Stock search is limited right now. Clear your search to see suggested stocks."}
          </p>
        )}
        {matchingStocks.length > 0 ? (
          <ul
            aria-label="Stock search results"
            ref={resultsRef}
            onKeyDown={(event) => {
              if (!(event.target instanceof HTMLInputElement)) return;
              if (event.key === "Enter") {
                event.preventDefault();
                event.target.click();
                return;
              }
              if (!searchTerm || !["ArrowUp", "ArrowDown"].includes(event.key))
                return;
              const inputs = Array.from(
                event.currentTarget.querySelectorAll("input"),
              );
              const index = inputs.indexOf(event.target);
              if (index < 0) return;
              event.preventDefault();
              const next = index + (event.key === "ArrowDown" ? 1 : -1);
              if (next < 0) document.getElementById(searchId)?.focus();
              else inputs[Math.min(next, inputs.length - 1)]?.focus();
            }}
            className={cn(
              searchTerm
                ? "grid grid-cols-1 gap-1 overflow-y-auto overscroll-contain"
                : "grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3",
            )}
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
                  <label className="relative flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 hover:bg-muted/60 has-checked:bg-muted has-checked:hover:bg-input has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring">
                    <input
                      type="checkbox"
                      aria-label={`${stock.symbol} ${stock.name}`}
                      checked={selected}
                      onChange={() => onToggleStock(stock)}
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                    {searchTerm ? (
                      <>
                        <span className="w-16 shrink-0 font-heading text-sm font-semibold">
                          {stock.symbol}
                        </span>
                        <span
                          title={stock.name}
                          className="line-clamp-2 min-w-0 flex-1 text-sm leading-tight wrap-anywhere"
                        >
                          {stock.name}
                        </span>
                      </>
                    ) : (
                      <StockIdentity stock={stock} />
                    )}
                    <StockSelectionIcon selected={selected} />
                  </label>
                </li>
              );
            })}
          </ul>
        ) : (
          status === "ready" && (
            <p role="status" className="py-3 text-sm text-muted-foreground">
              No matching stocks. Try another company or ticker.
            </p>
          )
        )}
      </div>
    </FieldSet>
  );
}
