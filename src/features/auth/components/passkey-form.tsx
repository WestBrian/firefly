import { useSignInWithUsernamePasskey } from "@convex-dev/auth/methods/username-passkey/react";
import { IconUser } from "@tabler/icons-react";
import { useForm, useStore } from "@tanstack/react-form";
import { useState } from "react";
import { Alert, AlertDescription } from "@/shared/components/ui/alert";
import { Button } from "@/shared/components/ui/button";
import { FieldGroup } from "@/shared/components/ui/field";
import { api } from "../../../../convex/_generated/api";
import { authErrorMessage } from "../lib/auth-errors";
import { syncAutofill } from "../lib/sync-autofill";
import { AuthInput } from "./auth-input";

export function PasskeyForm({ onBack }: { onBack: () => void }) {
  const { signIn, pending, autofill } = useSignInWithUsernamePasskey(api.auth);

  const [error, setError] = useState<string | null>(null);
  const form = useForm({
    defaultValues: { username: "" },
    onSubmit: async ({ value }) => {
      setError(null);
      const result = await signIn(value);
      if ("userError" in result) setError(authErrorMessage(result.userError));
    },
  });
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isPending = pending || isSubmitting;

  return (
    <div className="grid gap-3">
      <form
        method="post"
        aria-label="Continue with passkey"
        onSubmit={(event) => {
          event.preventDefault();
          if (pending || form.state.isSubmitting) return;
          syncAutofill(event.currentTarget, ["username"], form);

          void form
            .handleSubmit()
            .catch(() => setError("Something went wrong. Please try again."));
        }}
      >
        <FieldGroup>
          <form.Field name="username">
            {(field) => (
              <AuthInput
                field={field}
                disabled={isPending}
                label="Username"
                type="text"
                autoComplete="username webauthn"
                description="Use your passkey username or choose a new one to create an account."
                icon={<IconUser />}
              />
            )}
          </form.Field>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {autofill.lastError && (
            <Alert variant="destructive">
              <AlertDescription>
                {authErrorMessage(autofill.lastError)}
              </AlertDescription>
            </Alert>
          )}
          <Button
            type="submit"
            isDisabled={isPending}
            className="w-full"
            size="lg"
          >
            {isPending ? "Please wait…" : "Continue with passkey"}
          </Button>
        </FieldGroup>
      </form>
      <Button variant="link" onPress={onBack} isDisabled={isPending}>
        Back to sign-in options
      </Button>
    </div>
  );
}
