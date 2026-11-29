import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const convex = (...args: string[]) =>
  execFileSync("npx", ["convex", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });

const ensureTestUser = () => {
  const stdout = convex("run", "seed:ensureTestUser", "{}");
  return JSON.parse(stdout) as {
    userId: string;
    email: string;
    password: string;
    created: boolean;
    emailAttached: boolean;
  };
};

try {
  let account = ensureTestUser();
  if (!account.emailAttached) {
    const dir = mkdtempSync(join(tmpdir(), "firefly-seed-"));
    try {
      const file = join(dir, "verifiedEmails.jsonl");
      writeFileSync(
        file,
        `${JSON.stringify({
          email: account.email,
          normalizedEmail: account.email.toLowerCase().normalize("NFC"),
          userId: account.userId,
          isPrimary: true,
        })}\n`,
      );
      convex(
        "import",
        "--component",
        "authEmail",
        "--table",
        "verifiedEmails",
        "--append",
        file,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
    account = ensureTestUser();
    if (!account.emailAttached) {
      throw new Error("Verified email is still missing after import.");
    }
  }
  console.log(`email=${account.email}`);
  console.log(`password=${account.password}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
