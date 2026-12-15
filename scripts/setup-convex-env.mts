import { NodeRuntime, NodeServices } from "@effect/platform-node";
import {
  ConfigProvider,
  Console,
  Data,
  Effect,
  Path,
  Runtime,
  Stream,
} from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { convexEnvSchema } from "../convex/env.schema.mts";

class SetupError extends Data.TaggedError("SetupError")<{
  message: string;
  exitCode?: number;
}> {
  readonly [Runtime.errorReported] = false;

  get [Runtime.errorExitCode]() {
    return this.exitCode ?? 1;
  }
}

const dotenv = (path: string) =>
  ConfigProvider.fromDotEnv({ path, preserveEmptyStrings: true }).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "NotFound",
      () => Effect.succeed(ConfigProvider.fromEnvRecord({})),
    ),
  );

const loopbackUrl = /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d+\/?$/u;

const verifyLocalDeployment = (
  envFile: string,
  developmentEnvFile: string,
  phase: "selected" | "configured",
) =>
  Effect.gen(function* () {
    const selected = yield* dotenv(envFile);
    const deployment = yield* selected.load(["CONVEX_DEPLOYMENT"]);
    if (!deployment?.value || !/^local:[\w-]+$/u.test(deployment.value)) {
      return yield* new SetupError({
        message:
          "Convex did not leave a local deployment selected in .env.local. Check CONVEX_DEPLOYMENT for an export prefix or duplicate assignments.",
      });
    }

    const development = yield* dotenv(developmentEnvFile);
    const overrides = ConfigProvider.fromEnv({
      preserveEmptyStrings: true,
    }).pipe(ConfigProvider.orElse(development));
    for (const name of [
      "NEXT_PUBLIC_CONVEX_URL",
      "NEXT_PUBLIC_CONVEX_SITE_URL",
    ]) {
      // Deployment selection writes the client URL. Convex dev writes the site URL.
      const urlIsReady =
        phase === "configured" || name === "NEXT_PUBLIC_CONVEX_URL";
      const local = yield* selected.load([name]);
      const localUrl = URL.parse(local?.value ?? "");
      if (urlIsReady && (!localUrl || !loopbackUrl.test(localUrl.href))) {
        return yield* new SetupError({
          message: `Expected a local ${name} in .env.local after selecting the local deployment.`,
        });
      }

      const override = yield* overrides.load([name]);
      if (!override) continue;
      const overrideUrl = URL.parse(override.value ?? "");
      if (
        !overrideUrl ||
        !loopbackUrl.test(overrideUrl.href) ||
        (urlIsReady && overrideUrl.href !== localUrl?.href)
      ) {
        return yield* new SetupError({
          message: `Remove the conflicting ${name} from your shell or .env.development.local before running dev:local.`,
        });
      }
    }
  });

const runConvex = (
  cwd: string,
  args: string[],
  options: { input?: string; captureOutput?: boolean; detached?: boolean } = {},
) =>
  Effect.gen(function* () {
    const { input, captureOutput, detached } = options;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const command = ChildProcess.make("npx", ["convex", ...args], {
      cwd,
      detached,
      stdin:
        input === undefined
          ? "inherit"
          : Stream.encodeText(Stream.make(`${input}\n`)),
      stdout: captureOutput ? "pipe" : "inherit",
      stderr: "inherit",
      killSignal: "SIGINT",
      forceKillAfter: "5 seconds",
    });
    const child = yield* spawner.spawn(command);
    const [output, code] = yield* Effect.all(
      [
        captureOutput
          ? child.stdout.pipe(Stream.decodeText, Stream.mkString)
          : Effect.succeed(""),
        child.exitCode,
      ],
      { concurrency: 2 },
    );
    if (code !== 0) {
      return yield* new SetupError({
        message: `convex ${args.join(" ")} exited with ${code}.`,
        exitCode: code,
      });
    }
    return output;
  }).pipe(Effect.scoped);

const program = Effect.gen(function* () {
  const args = process.argv.slice(2);
  const startLocal = args.length === 1 && args[0] === "--start-local";
  const verifyLocal = args.length === 1 && args[0] === "--verify-local";
  if (args.length > 0 && !startLocal && !verifyLocal) {
    return yield* new SetupError({
      message:
        "Usage: node scripts/setup-convex-env.mts [--start-local | --verify-local]",
    });
  }

  const path = yield* Path.Path;
  const root = yield* path.fromFileUrl(new URL("../", import.meta.url));
  const envFile = path.join(root, ".env.local");
  const developmentEnvFile = path.join(root, ".env.development.local");
  if (verifyLocal) {
    return yield* verifyLocalDeployment(
      envFile,
      developmentEnvFile,
      "configured",
    );
  }
  const exported = ConfigProvider.fromEnv({ preserveEmptyStrings: true });
  const localEnv = yield* dotenv(envFile);
  const config = exported.pipe(ConfigProvider.orElse(localEnv));
  const deployment = startLocal ? ["--deployment", "local"] : [];

  if (startLocal) {
    const projectEnv = yield* dotenv(path.join(root, ".env"));
    const deploymentConfig = config.pipe(ConfigProvider.orElse(projectEnv));
    const conflicts: string[] = [];
    for (const name of [
      "CONVEX_DEPLOY_KEY",
      "CONVEX_DEPLOYMENT_TOKEN",
      "CONVEX_SELF_HOSTED_URL",
      "CONVEX_SELF_HOSTED_ADMIN_KEY",
    ]) {
      const entry = yield* deploymentConfig.load([name]);
      if (entry?.value) conflicts.push(name);
    }
    const exportedDeployment = yield* exported.load(["CONVEX_DEPLOYMENT"]);
    if (exportedDeployment?.value !== undefined) {
      conflicts.push("CONVEX_DEPLOYMENT");
    }
    if (conflicts.length > 0) {
      return yield* new SetupError({
        message: `Unset the deployment overrides before running dev:local: ${conflicts.join(", ")}.`,
      });
    }
    yield* runConvex(root, ["deployment", "select", "local"], {
      detached: false,
    });
    yield* verifyLocalDeployment(envFile, developmentEnvFile, "selected");
  }

  const output = yield* runConvex(
    root,
    ["env", "list", "--names-only", ...deployment],
    { captureOutput: true },
  );
  const configured = new Set(output.split(/\r?\n/));
  const settings = new Map<string, string>();
  const missing: string[] = [];
  for (const [name, validator] of Object.entries(convexEnvSchema)) {
    const entry = yield* config.load([name]);
    if (entry?.value) {
      settings.set(name, entry.value);
    } else if (validator.isOptional === "required" && !configured.has(name)) {
      missing.push(name);
    }
  }
  if (missing.length > 0) {
    return yield* new SetupError({
      message: missing
        .map(
          (name) =>
            `Missing ${name}. Export it, add it to .env.local, or set it on the Convex deployment.`,
        )
        .join("\n"),
    });
  }

  for (const [name, value] of settings) {
    yield* runConvex(root, ["env", "set", name, ...deployment], {
      input: value,
    });
  }

  if (startLocal) {
    yield* runConvex(root, [
      "dev",
      "--env-file",
      envFile,
      "--start",
      "node scripts/setup-convex-env.mts --verify-local && npm run seed:stocks -- --env-file .env.local && next dev",
    ]);
  }
}).pipe(
  Effect.tapErrorTag("SetupError", (error) => Console.error(error.message)),
  Effect.provide(NodeServices.layer),
);

NodeRuntime.runMain(program);
