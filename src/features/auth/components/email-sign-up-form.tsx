import { useSignUpWithEmailPassword } from "@convex-dev/auth/methods/email-password/react";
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

export function EmailSignUpForm({
  onBack,
  onSent,
}: {
  onBack: () => void;
  onSent: () => void;
}) {
  const { signUp, pending } = useSignUpWithEmailPassword(api.auth);

  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { email: "", password: "" },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await signUp(value);
      if (result.success) onSent();
      else setError(authErrorMessage(result.userError));
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isPending = pending || isSubmitting;

  return (
    <div className="grid gap-3">
      <form
        method="post"
        aria-label="Create account"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || form.state.isSubmitting) return;
          syncAutofill(event.currentTarget, ["email", "password"], form);

          void form
            .handleSubmit()
            .catch(() => setError("Something went wrong. Please try again."));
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
                autoComplete="new-password"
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
          >
            {isPending ? "Please wait…" : "Create account"}
          </Button>
        </FieldGroup>
      </form>
      <Button variant="link" onPress={onBack} isDisabled={isPending}>
        Back to sign in
      </Button>
    </div>
  );
}
