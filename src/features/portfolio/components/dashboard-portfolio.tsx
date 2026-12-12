"use client";

import { IconArrowRight } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation, useQuery } from "convex/react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useId, useState } from "react";
import { stockLogos } from "@/features/portfolio/assets/stock-logos";
import {
  MAX_PORTFOLIO_NAME_LENGTH,
  MOBILE_SUGGESTED_STOCK_LIMIT,
  starterStocks,
  suggestedStocks,
} from "@/features/portfolio/constants";
import { findStarterStock } from "@/features/portfolio/lib/find-starter-stock";
import { portfolioErrorMessage } from "@/features/portfolio/lib/portfolio-error-message";
import type { Stock, StockSymbol } from "@/features/portfolio/types";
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
  FieldLegend,
  FieldSet,
} from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { Separator } from "@/shared/components/ui/separator";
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
          {portfolio.symbols.map((symbol) => {
            const stock = findStarterStock(symbol);
            return (
              <li key={symbol} className="flex items-center py-2">
                {stock ? <StockIdentity stock={stock} /> : symbol}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function StockIdentity({ stock }: { stock: Stock }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Image
        src={stockLogos[stock.symbol]}
        alt=""
        unoptimized
        className="size-9 shrink-0 rounded-lg object-contain"
      />
      <span className="grid min-w-0 gap-0.5">
        <span className="text-sm leading-tight font-medium">{stock.name}</span>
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

function FirstPortfolioForm() {
  const nameId = useId();
  const searchId = useId();
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const createFirst = useMutation(api.portfolios.createFirst);
  const form = useForm({
    defaultValues: { name: "", symbols: [] as StockSymbol[] },
    onSubmit: async ({ value }) => {
      if (!value.name.trim() || value.symbols.length === 0) return;

      setError("");
      try {
        await createFirst(value);
      } catch (error) {
        setError(portfolioErrorMessage(error));
      }
    },
  });
  const { name, symbols } = useStore(form.store, (state) => state.values);
  const isSaving = useStore(form.store, (state) => state.isSubmitting);

  const searchTerm = search.trim().toLowerCase();
  const matchingStocks = searchTerm
    ? starterStocks.filter(
        (stock) =>
          stock.symbol.toLowerCase().includes(searchTerm) ||
          stock.name.toLowerCase().includes(searchTerm),
      )
    : suggestedStocks;
  const canSubmit = name.trim().length > 0 && symbols.length > 0 && !isSaving;

  function toggleStock(symbol: StockSymbol) {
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
            Create your first portfolio
          </CardTitle>
          <CardDescription>
            Give it a name and choose at least one stock to track.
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
              <FieldLabel htmlFor={nameId}>Portfolio name</FieldLabel>
              <form.Field name="name">
                {(field) => (
                  <Input
                    id={nameId}
                    name={field.name}
                    placeholder="e.g. Long-term portfolio"
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                    onBlur={field.handleBlur}
                    maxLength={MAX_PORTFOLIO_NAME_LENGTH}
                    className="h-10"
                    disabled={isSaving}
                    required
                  />
                )}
              </form.Field>
            </Field>

            <Separator />

            <FieldSet className="min-w-0" disabled={isSaving}>
              <FieldLegend className="sr-only">Stocks</FieldLegend>
              <Field>
                <FieldLabel htmlFor={searchId}>Search stocks</FieldLabel>
                <Input
                  id={searchId}
                  type="search"
                  placeholder="Company or ticker"
                  value={search}
                  className="h-10"
                  onChange={(event) => setSearch(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                    }
                  }}
                />
              </Field>
              <div className="grid gap-2">
                <h2 className="text-sm font-semibold">
                  {searchTerm ? "Search results" : "Suggested stocks"}
                </h2>
                {matchingStocks.length > 0 ? (
                  <ul
                    aria-label="Stock search results"
                    className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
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
                          <label className="relative flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 hover:bg-muted/60 has-checked:bg-muted has-focus-visible:ring-2 has-focus-visible:ring-ring">
                            <input
                              type="checkbox"
                              aria-label={`${stock.symbol} ${stock.name}`}
                              checked={selected}
                              onChange={() => toggleStock(stock.symbol)}
                              className="absolute inset-0 size-full cursor-pointer opacity-0"
                            />
                            <StockIdentity stock={stock} />
                            <StockSelectionIcon selected={selected} />
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p
                    role="status"
                    className="py-3 text-sm text-muted-foreground"
                  >
                    No matching stocks. Try another company or ticker.
                  </p>
                )}
              </div>
            </FieldSet>

            <div className="grid gap-3">
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:gap-6">
                <Button
                  type="submit"
                  size="lg"
                  isDisabled={!canSubmit}
                  className="h-10 w-full sm:w-auto sm:min-w-36"
                >
                  {isSaving ? "Creating portfolio…" : "Create portfolio"}
                  <IconArrowRight aria-hidden="true" />
                </Button>
                <div className="flex w-full min-w-0 items-center sm:min-h-10 sm:flex-1">
                  <p aria-live="polite" className="sr-only">
                    {symbols.length === 1
                      ? "1 stock selected"
                      : `${symbols.length} stocks selected`}
                  </p>
                  <SelectedStockBadges
                    symbols={symbols}
                    isDisabled={isSaving}
                    onRemove={toggleStock}
                  />
                </div>
              </div>
              <FieldError>{error}</FieldError>
            </div>
          </form>
        </CardContent>
      </div>
    </Card>
  );
}
