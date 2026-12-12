import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedStocks } from "../constants";

export function PortfolioLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading portfolio…</span>
      <div aria-hidden="true" className="grid max-w-3xl gap-8">
        <div className="grid gap-3">
          <Skeleton className="h-10 w-full max-w-lg sm:h-12" />
          <Skeleton className="h-6 w-4/5 max-w-sm" />
        </div>
        <div className="grid gap-7 sm:gap-8">
          <div className="grid max-w-sm gap-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="grid gap-4">
            <div className="grid max-w-sm gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="grid gap-2">
              <Skeleton className="h-5 w-28" />
              <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                {suggestedStocks.map(({ symbol }, index) => (
                  <div
                    key={symbol}
                    className={cn(
                      "flex min-h-14 items-center gap-3 px-2",
                      index >= MOBILE_SUGGESTED_STOCK_LIMIT && "hidden sm:flex",
                    )}
                  >
                    <Skeleton className="size-9 shrink-0" />
                    <div className="grid flex-1 gap-1">
                      <Skeleton className="h-4 w-24 max-w-full" />
                      <Skeleton className="h-3 w-10" />
                    </div>
                    <Skeleton className="size-4 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Skeleton className="h-10 w-full sm:w-36" />
        </div>
      </div>
    </div>
  );
}
