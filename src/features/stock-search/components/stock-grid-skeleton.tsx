import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedStocks } from "../constants";

export function StockGridSkeleton({
  singleRow = false,
}: {
  singleRow?: boolean;
}) {
  const cells = singleRow ? suggestedStocks.slice(0, 3) : suggestedStocks;
  return (
    <div
      aria-hidden="true"
      className="grid w-full grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3"
    >
      {cells.map(({ symbol }, index) => (
        <div
          key={symbol}
          className={cn(
            "flex h-12 items-center gap-3 px-2",
            index >= MOBILE_SUGGESTED_STOCK_LIMIT && "hidden sm:flex",
            singleRow && index === 1 && "hidden sm:flex",
            singleRow && index === 2 && "hidden lg:flex",
          )}
        >
          <Skeleton className="size-9 shrink-0" />
          <div className="grid min-w-0 flex-1 gap-1">
            <Skeleton className="h-4 w-24 max-w-full" />
            <Skeleton className="h-3 w-10" />
          </div>
          <Skeleton className="size-4 shrink-0" />
        </div>
      ))}
    </div>
  );
}
