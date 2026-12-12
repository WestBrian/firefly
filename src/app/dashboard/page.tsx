import { IconChartLine } from "@tabler/icons-react";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { DashboardPortfolio } from "@/features/portfolio/components/dashboard-portfolio";
import { isAuthenticatedNextjs } from "@/shared/providers/convex";
import { APP_NAME } from "@/shared/lib/constants";

// TODO(#11): Remove after upgrading to a Next.js release with the validation fix.
export const instant = false;

export default async function Dashboard() {
  if (!(await isAuthenticatedNextjs())) redirect("/");

  return (
    <div className="min-h-svh bg-background">
      <header>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5 sm:px-10">
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
              <IconChartLine aria-hidden="true" className="size-4" />
            </span>
            <span className="font-heading text-lg font-semibold">
              {APP_NAME}
            </span>
          </div>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl gap-3 px-6 pt-8 pb-16 sm:px-10 sm:pt-12 sm:pb-24">
        <h1 className="text-sm font-medium text-muted-foreground">Dashboard</h1>
        <DashboardPortfolio />
      </main>
    </div>
  );
}
