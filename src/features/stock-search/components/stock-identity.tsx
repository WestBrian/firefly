import Image from "next/image";
import { cn } from "@/shared/lib/utils";
import { stockLogos } from "../assets/stock-logos";
import { findStarterStock } from "../lib/find-starter-stock";
import type { Stock } from "../types";

export function StockIdentity({
  stock,
  compact,
}: {
  stock: Stock;
  compact?: boolean;
}) {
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
      <span className="grid min-w-0 grid-cols-1 gap-0.5">
        <span
          className={cn(
            "text-sm leading-tight font-medium",
            compact ? "truncate" : "line-clamp-2 wrap-anywhere",
          )}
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
