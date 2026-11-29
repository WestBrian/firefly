import { notFound, redirect } from "next/navigation";
import { env } from "@/env";
import { AgentEnterClient } from "@/features/auth/components/agent-enter-client";
import { isAgentEnterEnabled } from "@/features/auth/lib/agent-enter";
import { isAuthenticatedNextjs } from "@/shared/providers/convex";

// TODO(#11): Remove after upgrading to a Next.js release with the validation fix.
export const instant = false;

export default async function AgentEnter() {
  if (await isAuthenticatedNextjs()) redirect("/dashboard");
  if (
    !isAgentEnterEnabled({
      convexUrl: env.NEXT_PUBLIC_CONVEX_URL,
      nodeEnv: env.NODE_ENV,
    })
  )
    notFound();

  return <AgentEnterClient />;
}
