import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { StockGridSkeleton } from "@/features/stock-search/components/stock-grid-skeleton";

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
              <StockGridSkeleton />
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
