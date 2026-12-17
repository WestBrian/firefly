import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { expect } from "@playwright/test";
import convexPackage from "convex/package.json";

const exec = promisify(execFile);
const convexCli = join(
  dirname(require.resolve("convex/package.json")),
  convexPackage.bin.convex,
);

export function newEmailAccount() {
  return {
    email: `firefly-${randomUUID()}@example.test`,
    password: `Firefly-${randomUUID()}`,
  };
}

export type EmailAccount = ReturnType<typeof newEmailAccount>;

export type EmailLinkPath = "/validate-email" | "/reset-password";

export async function readEmailLink({
  origin,
  to,
  path,
}: {
  origin: string;
  to: string;
  path: EmailLinkPath;
}) {
  const project = process.env.E2E_PROJECT_DIR;
  if (!project) throw new Error("Run the suite with npm run test:e2e.");

  let link = "";
  await expect
    .poll(
      async () => {
        const { stdout } = await exec(
          process.execPath,
          [
            convexCli,
            "run",
            "--component",
            "resend",
            "lib:latest",
            JSON.stringify({ to }),
          ],
          { cwd: project, timeout: 5_000 },
        );
        const message: unknown = stdout ? JSON.parse(stdout) : null;
        const candidates =
          typeof message === "string"
            ? (message.match(/https?:\/\/\S+/g) ?? [])
            : [];
        link =
          candidates
            .map((candidate) => new URL(candidate))
            .find(
              (url) =>
                url.origin === origin &&
                url.pathname === path &&
                url.searchParams.get("code"),
            )?.href ?? "";
        return Boolean(link);
      },
      { message: `Expected an email with a ${path} link` },
    )
    .toBe(true);
  return link;
}
