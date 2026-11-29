"use client";

import { useSignInWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { Authenticated } from "convex/react";
import { redirect } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AGENT_TEST_USER } from "@/shared/lib/agent-test-user";
import { api } from "../../../../convex/_generated/api";
import { authErrorMessage } from "../lib/auth-errors";

export function AgentEnterClient() {
  const { signIn } = useSignInWithEmailPassword(api.auth);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    signIn(AGENT_TEST_USER)
      .then((result) => {
        if ("userError" in result) setError(authErrorMessage(result.userError));
      })
      .catch(() => setError("Sign-in failed. Is the test user seeded?"));
  }, [signIn]);

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <p role="status">{error ?? "Signing in as the agent test user…"}</p>
      <Authenticated>
        <RedirectToDashboard />
      </Authenticated>
    </main>
  );
}

function RedirectToDashboard() {
  return redirect("/dashboard");
}
