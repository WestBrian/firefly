import { useSignInWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
import { IconMail, IconLock } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { FieldGroup } from "@/shared/components/ui/field";
import { api } from "../../../../convex/_generated/api";
import { authErrorMessage } from "../lib/auth-errors";
import { syncAutofill } from "../lib/sync-autofill";
import { AuthInput } from "./auth-input";

export function EmailSignInForm({
  onSubmittingChange,
}: {
  onSubmittingChange: (submitting: boolean) => void;
}) {
  const { signIn, pending } = useSignInWithEmailPassword(api.auth);

  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { email: "", password: "" },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await signIn(value);
      if ("userError" in result) setError(authErrorMessage(result.userError));
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isPending = pending || isSubmitting;

  return (
    <form
      method="post"
      aria-label="Sign in with email"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || form.state.isSubmitting) return;
        syncAutofill(event.currentTarget, ["email", "password"], form);
        onSubmittingChange(true);
        void form
          .handleSubmit()
          .catch(() => setError("Something went wrong. Please try again."))
          .finally(() => onSubmittingChange(false));
      }}
    >
      <FieldGroup>
        <form.Field name="email">
          {(field) => (
            <AuthInput
              field={field}
              disabled={isPending}
              label="Email address"
              type="email"
              placeholder="you@example.com"
              autoComplete="username"
              icon={<IconMail />}
            />
          )}
        </form.Field>
        <form.Field name="password">
          {(field) => (
            <AuthInput
              field={field}
              disabled={isPending}
              label="Password"
              type="password"
              autoComplete="current-password"
              icon={<IconLock />}
            />
          )}
        </form.Field>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          isDisabled={isPending}
          className="w-full"
          size="lg"
          variant="secondary"
        >
          {isPending ? "Please wait…" : "Sign in"}
        </Button>
      </FieldGroup>
    </form>
  );
}
