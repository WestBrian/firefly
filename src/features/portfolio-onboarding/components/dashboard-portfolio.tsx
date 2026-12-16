"use client";

import { useQuery } from "convex/react";
import { StockIdentity } from "@/features/stock-search/components/stock-identity";
import { ConvexAuthGate } from "@/shared/components/convex-auth-gate";
import { api } from "../../../../convex/_generated/api";
import { FirstPortfolioForm } from "./first-portfolio-form";
import { PortfolioLoading } from "./portfolio-loading";
import { PortfolioUnauthenticated } from "./portfolio-unauthenticated";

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
          {portfolio.stocks.map((stock) => (
            <li key={stock.symbol} className="flex min-w-0 items-center py-2">
              <StockIdentity stock={stock} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
