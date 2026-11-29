import { EmailLink } from "@/features/auth/components/email-link";

export default function ResetPasswordPage() {
  return <EmailLink flow="recovery" />;
}
