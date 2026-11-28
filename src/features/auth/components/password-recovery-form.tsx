import { useStartPasswordRecovery } from "@convex-dev/auth/methods/email-password/react";
import { IconMail } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { FieldGroup } from "@/shared/components/ui/field";
import { api } from "../../../../convex/_generated/api";
import { authErrorMessage } from "../lib/auth-errors";
import { syncAutofill } from "../lib/sync-autofill";
import { AuthInput } from "./auth-input";

export function PasswordRecoveryForm({
  onBack,
  onSent,
}: {
  onBack: () => void;
  onSent: () => void;
}) {
  const { startPasswordRecovery, pending } = useStartPasswordRecovery(api.auth);

  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { email: "" },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await startPasswordRecovery(value);
      if (result.success || result.userError.error === "EMAIL_NOT_FOUND")
        onSent();
      else setError(authErrorMessage(result.userError));
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isPending = pending || isSubmitting;

  return (
    <div className="grid gap-3">
      <form
        method="post"
        aria-label="Request a password reset"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || form.state.isSubmitting) return;
          syncAutofill(event.currentTarget, ["email"], form);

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
            {isPending ? "Please wait…" : "Send reset link"}
          </Button>
        </FieldGroup>
      </form>
      <Button variant="link" onPress={onBack} isDisabled={isPending}>
        Back to sign in
      </Button>
    </div>
  );
}
