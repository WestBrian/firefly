import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { MOBILE_SUGGESTED_STOCK_LIMIT, suggestedStocks } from "../constants";

export function PortfolioLoading() {
  return (
    <Card
      variant="panel"
      role="status"
      className="mx-auto my-auto w-full max-w-2xl"
    >
      <span className="sr-only">Loading portfolio…</span>
      <div aria-hidden="true" className="grid gap-6">
        <CardHeader className="justify-items-center">
          <Skeleton className="h-7 w-4/5 max-w-80 sm:h-8" />
          <Skeleton className="h-5 w-full max-w-72" />
        </CardHeader>
        <CardContent>
          <div className="grid gap-5">
            <div className="grid gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="mt-3 grid gap-4">
              <div className="grid gap-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-full" />
              </div>
              <div className="grid gap-2">
                <Skeleton className="h-5 w-28" />
                <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                  {suggestedStocks.map(({ symbol }, index) => (
                    <div
                      key={symbol}
                      className={cn(
                        "flex min-h-12 items-center gap-3 px-2",
                        index >= MOBILE_SUGGESTED_STOCK_LIMIT &&
                          "hidden sm:flex",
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
            <div className="grid gap-3">
              <div className="h-7 sm:hidden" />
              <Skeleton className="h-10 w-full sm:ml-auto sm:w-36" />
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}
