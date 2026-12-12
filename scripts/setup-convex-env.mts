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

const required = ["SITE_URL", "RESEND_KEY", "SENDER_EMAIL", "SENDER_NAME"];
const optional = ["PASSKEY_RP_ID", "PASSKEY_ORIGIN"];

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
  if (args.length > 0 && !startLocal) {
    return yield* new SetupError({
      message: "Usage: node scripts/setup-convex-env.mts [--start-local]",
    });
  }

  const path = yield* Path.Path;
  const root = yield* path.fromFileUrl(new URL("../", import.meta.url));
  const exported = ConfigProvider.fromEnv({ preserveEmptyStrings: true });
  const localEnv = yield* dotenv(path.join(root, ".env.local"));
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
  }

  const output = yield* runConvex(
    root,
    ["env", "list", "--names-only", ...deployment],
    { captureOutput: true },
  );
  const configured = new Set(output.split(/\r?\n/));
  const settings = new Map<string, string>();
  for (const name of [...required, ...optional]) {
    const entry = yield* config.load([name]);
    if (entry?.value) settings.set(name, entry.value);
  }
  const missing = required.filter(
    (name) => !settings.has(name) && !configured.has(name),
  );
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

  if (startLocal) yield* runConvex(root, ["dev", "--start", "next dev"]);
}).pipe(
  Effect.tapErrorTag("SetupError", (error) => Console.error(error.message)),
  Effect.provide(NodeServices.layer),
);

NodeRuntime.runMain(program);
