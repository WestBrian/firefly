import { IconArrowRight } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useMutation } from "convex/react";
import { motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import {
  DEFAULT_PORTFOLIO_NAME,
  MAX_PORTFOLIO_NAME_LENGTH,
  MAX_PORTFOLIO_STOCKS,
} from "@/features/portfolio-onboarding/constants";
import { portfolioErrorMessage } from "@/features/portfolio-onboarding/lib/portfolio-error-message";
import { SelectedStockBadges } from "@/features/stock-search/components/selected-stock-badges";
import { StockPicker } from "@/features/stock-search/components/stock-picker";
import type { Stock } from "@/features/stock-search/types";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/shared/components/ui/field";
import { Input } from "@/shared/components/ui/input";
import { api } from "../../../../convex/_generated/api";

const MotionCard = motion.create(Card);

export function FirstPortfolioForm() {
  const nameId = useId();
  const reducedMotion = useReducedMotion();
  const [error, setError] = useState("");
  const createFirst = useMutation(api.portfolios.createFirst);
  const form = useForm({
    defaultValues: { name: "", stocks: [] as Stock[] },
    onSubmit: async ({ value }) => {
      if (value.stocks.length === 0) return;

      setError("");
      try {
        await createFirst({
          name: value.name,
          symbols: value.stocks.map((stock) => stock.symbol),
        });
      } catch (error) {
        setError(portfolioErrorMessage(error));
      }
    },
  });
  const stocks = useStore(form.store, (state) => state.values.stocks);
  const isSaving = useStore(form.store, (state) => state.isSubmitting);
  const canSubmit = stocks.length > 0 && !isSaving;

  function toggleStock(stock: Stock) {
    const selected = stocks.some(
      (candidate) => candidate.symbol === stock.symbol,
    );
    if (!selected && stocks.length >= MAX_PORTFOLIO_STOCKS) {
      setError(`Select up to ${MAX_PORTFOLIO_STOCKS} stocks.`);
      return;
    }
    setError("");
    form.setFieldValue(
      "stocks",
      selected
        ? stocks.filter((candidate) => candidate.symbol !== stock.symbol)
        : [...stocks, stock],
    );
  }

  return (
    <MotionCard
      variant="panel"
      className="mx-auto my-auto w-full max-w-2xl"
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0.25 : 0.3,
        ease: [0.23, 1, 0.32, 1],
      }}
    >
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

            <StockPicker
              className="mt-3"
              selectedStocks={stocks}
              onToggleStock={toggleStock}
              disabled={isSaving}
              required
            />

            <div className="grid gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                <div className="flex min-w-0 items-center sm:flex-1">
                  <p aria-live="polite" className="sr-only">
                    {stocks.length === 1
                      ? "1 stock selected"
                      : `${stocks.length} stocks selected`}
                  </p>
                  <SelectedStockBadges
                    stocks={stocks}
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
    </MotionCard>
  );
}
