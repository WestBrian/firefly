"use client";

import { IconArrowRight, IconSearch } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery } from "convex/react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { stockLogos } from "@/features/portfolio-onboarding/assets/stock-logos";
import {
  DEFAULT_PORTFOLIO_NAME,
  MAX_PORTFOLIO_NAME_LENGTH,
  MAX_PORTFOLIO_STOCKS,
  MOBILE_SUGGESTED_STOCK_LIMIT,
  starterStocks,
  suggestedStocks,
} from "@/features/portfolio-onboarding/constants";
import { findStarterStock } from "@/features/portfolio-onboarding/lib/find-starter-stock";
import { portfolioErrorMessage } from "@/features/portfolio-onboarding/lib/portfolio-error-message";
import { searchStocks } from "@/features/portfolio-onboarding/lib/search-stocks";
import type {
  CatalogStock,
  Stock,
} from "@/features/portfolio-onboarding/types";
import { ConvexAuthGate } from "@/shared/components/convex-auth-gate";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import {
  Field,
  FieldError,
  FieldLabel,
  FieldSet,
} from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/shared/components/ui/input-group";
import { cn } from "@/shared/lib/utils";
import { api } from "../../../../convex/_generated/api";
import { PortfolioLoading } from "./portfolio-loading";
import { PortfolioUnauthenticated } from "./portfolio-unauthenticated";
import { SelectedStockBadges } from "./selected-stock-badges";

export function DashboardPortfolio() {
  return (
    <ConvexAuthGate
      loading={<PortfolioLoading />}
      unauthenticated={<PortfolioUnauthenticated />}
    >
      <AuthenticatedPortfolio />
    </ConvexAuthGate>
  );
}

function AuthenticatedPortfolio() {
  const portfolio = useQuery(api.portfolios.getMine);

  if (portfolio === undefined) return <PortfolioLoading />;
  if (portfolio === null) return <FirstPortfolioForm />;

  return (
    <section className="grid max-w-4xl gap-10">
      <h1 className="text-4xl font-semibold tracking-tight wrap-anywhere sm:text-5xl">
        {portfolio.name}
      </h1>
      <div className="grid gap-4">
        <h2 className="text-sm font-semibold">Tracked stocks</h2>
        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {portfolio.stocks.map((stock) => (
            <li key={stock.symbol} className="flex min-w-0 items-center py-2">
              <StockIdentity stock={stock} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function StockIdentity({ stock }: { stock: Stock }) {
  const starter = findStarterStock(stock.symbol);
  return (
    <span className="flex min-w-0 items-center gap-3">
      {starter ? (
        <Image
          src={stockLogos[starter.symbol]}
          alt=""
          unoptimized
          className="size-9 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted font-heading text-xs font-semibold text-muted-foreground"
        >
          {stock.symbol.slice(0, 2)}
        </span>
      )}
      <span className="grid min-w-0 gap-0.5">
        <span
          className="line-clamp-2 text-sm leading-tight font-medium wrap-anywhere"
          title={stock.name}
        >
          {stock.name}
        </span>
        <span className="font-heading text-xs text-muted-foreground">
          {stock.symbol}
        </span>
      </span>
    </span>
  );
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

function useStockCatalog() {
  const prepareCatalog = useMutation(api.stockCatalog.prepare);
  const pages = useQuery(api.stockCatalog.listPages);
  const [prepareFailed, setPrepareFailed] = useState(false);
  useEffect(() => {
    void prepareCatalog({}).catch(() => setPrepareFailed(true));
  }, [prepareCatalog]);
  const catalog = useMemo(() => {
    const stocks = new Map<string, CatalogStock>();
    for (const page of pages ?? []) {
      for (const stock of page) stocks.set(stock.symbol, stock);
    }
    for (const stock of starterStocks) {
      stocks.set(stock.symbol, {
        ...stock,
        officialName: stocks.get(stock.symbol)?.name,
      });
    }
    return stocks;
  }, [pages]);

  if (pages?.length) return { catalog, status: "ready" };
  return {
    catalog,
    status: pages || prepareFailed ? "unavailable" : "loading",
  };
}

function FirstPortfolioForm() {
  const nameId = useId();
  const searchId = useId();
  const stockRequirementId = useId();
  const [search, setSearch] = useState("");
  const resultsRef = useRef<HTMLUListElement>(null);
  const { catalog, status } = useStockCatalog();
  const [error, setError] = useState("");
  const createFirst = useMutation(api.portfolios.createFirst);
  const form = useForm({
    defaultValues: { name: "", symbols: [] as string[] },
    onSubmit: async ({ value }) => {
      if (value.symbols.length === 0) return;

      setError("");
      try {
        await createFirst(value);
      } catch (error) {
        setError(portfolioErrorMessage(error));
      }
    },
  });
  const symbols = useStore(form.store, (state) => state.values.symbols);
  const isSaving = useStore(form.store, (state) => state.isSubmitting);

  const searchTerm = search.trim();
  const matchingStocks = useMemo(
    () =>
      searchTerm ? searchStocks(catalog.values(), searchTerm) : suggestedStocks,
    [catalog, searchTerm],
  );
  const canSubmit = symbols.length > 0 && !isSaving;

  function toggleStock(symbol: string) {
    if (!symbols.includes(symbol) && symbols.length >= MAX_PORTFOLIO_STOCKS) {
      setError(`Select up to ${MAX_PORTFOLIO_STOCKS} stocks.`);
      return;
    }
    setError("");
    form.setFieldValue("symbols", (selected) =>
      selected.includes(symbol)
        ? selected.filter((value) => value !== symbol)
        : [...selected, symbol],
    );
  }

  return (
    <Card variant="panel" className="mx-auto my-auto w-full max-w-2xl">
      <div className="grid gap-6">
        <CardHeader>
          <CardTitle role="heading" aria-level={1}>
            <span className="block text-balance">
              Create your first portfolio
            </span>
          </CardTitle>
          <CardDescription>
            <span className="block text-balance">
              Keep the stocks you want to follow together on your dashboard.
            </span>
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (canSubmit && !form.state.isSubmitting)
                void form.handleSubmit();
            }}
          >
            <Field>
              <FieldLabel htmlFor={nameId}>
                Portfolio name (optional)
              </FieldLabel>
              <form.Field name="name">
                {(field) => (
                  <Input
                    id={nameId}
                    name={field.name}
                    placeholder={DEFAULT_PORTFOLIO_NAME}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    maxLength={MAX_PORTFOLIO_NAME_LENGTH}
                    className="h-10"
                    disabled={isSaving}
                  />
                )}
              </form.Field>
            </Field>

            <FieldSet
              aria-label="Stocks"
              aria-describedby={stockRequirementId}
              className="mt-3 min-w-0"
              disabled={isSaving}
            >
              <span id={stockRequirementId} className="sr-only">
                Select at least one stock.
              </span>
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
                {searchTerm && status !== "ready" && (
                  <p
                    role="status"
                    className="py-2 text-sm text-muted-foreground"
                  >
                    {status === "loading"
                      ? "Loading stock catalog…"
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
                      if (
                        !searchTerm ||
                        !["ArrowUp", "ArrowDown"].includes(event.key)
                      )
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
                      const selected = symbols.includes(stock.symbol);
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
                              onChange={() => toggleStock(stock.symbol)}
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
                    <p
                      role="status"
                      className="py-3 text-sm text-muted-foreground"
                    >
                      No matching stocks. Try another company or ticker.
                    </p>
                  )
                )}
              </div>
            </FieldSet>

            <div className="grid gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex min-w-0 items-center sm:flex-1">
                  <p aria-live="polite" className="sr-only">
                    {symbols.length === 1
                      ? "1 stock selected"
                      : `${symbols.length} stocks selected`}
                  </p>
                  <SelectedStockBadges
                    symbols={symbols}
                    catalog={catalog}
                    isDisabled={isSaving}
                    onRemove={toggleStock}
                  />
                </div>
                <Button
                  type="submit"
                  size="lg"
                  isDisabled={!canSubmit}
                  className="h-10 w-full sm:w-auto sm:min-w-36 sm:shrink-0"
                >
                  {isSaving ? "Creating portfolio…" : "Create portfolio"}
                  <IconArrowRight aria-hidden="true" />
                </Button>
              </div>
              <FieldError>{error}</FieldError>
            </div>
          </form>
        </CardContent>
      </div>
    </Card>
  );
}
