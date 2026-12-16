import Image from "next/image";
import { cn } from "@/shared/lib/utils";
import { stockLogos } from "../assets/stock-logos";
import type { Stock } from "../types";

export function StockIdentity({
  stock,
  compact,
  loading,
}: {
  stock: Stock;
  compact?: boolean;
  loading?: boolean;
}) {
  const logo = loading ? undefined : stockLogos[stock.symbol];
  const placeholder =
    loading && "justify-self-start rounded-sm bg-muted text-transparent";
  return (
    <span className="flex min-w-0 items-center gap-3">
      {logo ? (
        <Image
          src={logo}
          alt=""
          unoptimized
          className="size-9 shrink-0 rounded-lg object-contain"
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg bg-muted font-heading text-xs font-semibold",
            loading ? "text-transparent" : "text-muted-foreground",
          )}
        >
          {stock.symbol.slice(0, 2)}
        </span>
      )}
      <span className="grid min-w-0 grid-cols-1 gap-0.5">
        <span
          className={cn(
            "text-sm leading-tight font-medium",
            compact ? "truncate" : "line-clamp-2 wrap-anywhere",
            placeholder,
          )}
          title={loading ? undefined : stock.name}
        >
          {stock.name}
        </span>
        <span
          className={cn(
            "font-heading text-xs",
            placeholder || "text-muted-foreground",
          )}
        >
          {stock.symbol}
        </span>
      </span>
    </span>
  );
}
