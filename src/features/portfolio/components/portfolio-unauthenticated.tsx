import Link from "next/link";

export function PortfolioUnauthenticated() {
  return (
    <p className="text-sm">
      Your session has ended.{" "}
      <Link href="/" className="underline underline-offset-4">
        Sign in
      </Link>
    </p>
  );
}
