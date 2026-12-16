import { cn } from "@/shared/lib/utils";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedSymbols } from "../constants";
import { StockRow } from "./stock-row";

export function StockGridSkeleton({
  singleRow = false,
}: {
  singleRow?: boolean;
}) {
  const cells = singleRow ? suggestedSymbols.slice(0, 3) : suggestedSymbols;
  return (
    <div
      aria-hidden="true"
      inert
      className="grid w-full grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
    >
      {cells.map((symbol, index) => (
        <div
          key={symbol}
          className={cn(
            index >= MOBILE_SUGGESTED_STOCK_LIMIT && "hidden sm:block",
            singleRow && index === 1 && "hidden sm:block",
            singleRow && index === 2 && "hidden lg:block",
          )}
        >
          <StockRow stock={{ symbol, name: "Company name" }} />
        </div>
      ))}
    </div>
  );
}
