import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/utils";
import type { Stock } from "../types";
import { StockIdentity } from "./stock-identity";

function StockSelectionIcon({
  selected,
  loading,
}: {
  selected: boolean;
  loading: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const transition = {
    duration: reducedMotion ? 0 : 0.18,
    ease: [0.23, 1, 0.32, 1],
  } as const;

  return (
    <svg
      aria-hidden="true"
      className={cn("size-4 shrink-0", {
        "rounded-sm bg-muted": loading,
        "text-foreground": selected,
        "text-muted-foreground": !selected,
      })}
      viewBox="0 0 24 24"
      fill="none"
      stroke={loading ? "none" : "currentColor"}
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

export function StockRow({
  stock,
  selected = false,
  onToggle,
}: {
  stock: Stock;
  selected?: boolean;
  onToggle?: () => void;
}) {
  const loading = onToggle === undefined;
  const Row = loading ? "span" : "label";

  return (
    <Row
      title={loading ? undefined : stock.name}
      data-slot={loading ? "skeleton" : "stock-row"}
      className={cn(
        "relative flex min-h-12 items-center justify-between gap-2 rounded-lg px-2",
        loading
          ? "animate-pulse motion-reduce:animate-none"
          : "cursor-pointer hover:bg-muted/60 has-checked:bg-muted has-checked:hover:bg-input has-focus-visible:ring-2 has-focus-visible:ring-inset has-focus-visible:ring-ring",
      )}
    >
      {onToggle && (
        <input
          type="checkbox"
          aria-label={`${stock.symbol} ${stock.name}`}
          checked={selected}
          onChange={onToggle}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      )}
      <StockIdentity stock={stock} compact loading={loading} />
      <StockSelectionIcon selected={selected} loading={loading} />
    </Row>
  );
}
