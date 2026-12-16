import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
} from "@effect/platform-node";
import { ConvexHttpClient } from "convex/browser";
import convexPackage from "convex/package.json" with { type: "json" };
import { makeFunctionReference } from "convex/server";
import type { ObjectType } from "convex/values";
import {
  Cause,
  Config,
  ConfigProvider,
  Effect,
  FileSystem,
  Option,
  Path,
  Schedule,
  Schema,
} from "effect";
import { NetAddress } from "effect/net";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import type { convexEnvSchema } from "../convex/env.schema.mts";
import { testStocks } from "../tests/e2e/fixtures/stocks.mts";

class TestRunnerError extends Schema.TaggedError<TestRunnerError>()(
  "TestRunnerError",
  { message: Schema.String },
) {}

const nodeCommand = (
  script: string,
  args: readonly string[],
  options: Pick<ChildProcess.CommandOptions, "cwd" | "env" | "forceKillAfter">,
) =>
  ChildProcess.make(process.execPath, [script, ...args], {
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
    killSignal: "SIGINT",
    ...options,
  });

const run = Effect.fnUntraced(function* (
  label: string,
  command: ChildProcess.Command,
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const code = yield* spawner.exitCode(command);
  if (code !== 0) {
    return yield* new TestRunnerError({
      message: `${label} exited with ${code}.`,
    });
  }
});

const waitFor = <A, E, R>(
  label: string,
  convex: ChildProcessSpawner.ChildProcessHandle,
  probe: Effect.Effect<A | undefined, E, R>,
) =>
  Effect.raceFirst(
    probe.pipe(
      Effect.flatMap(Effect.fromNullishOr),
      Effect.retry({
        schedule: Schedule.spaced("250 millis"),
        while: Cause.isNoSuchElementError,
      }),
      Effect.timeoutOrElse({
        duration: "90 seconds",
        orElse: () =>
          new TestRunnerError({ message: `Timed out waiting for ${label}.` }),
      }),
    ),
    convex.exitCode.pipe(
      Effect.flatMap(
        (code) =>
          new TestRunnerError({
            message: `Local Convex exited with ${code} while waiting for ${label}.`,
          }),
      ),
    ),
  );

const allocateAppPort = NodeSocketServer.make({
  host: "127.0.0.1",
  port: 0,
}).pipe(
  Effect.map(({ address }) => address),
  Effect.filterOrFail(
    NetAddress.isInetAddress,
    () =>
      new TestRunnerError({
        message: "Could not allocate a TCP port for Next.js.",
      }),
  ),
  Effect.map(({ port }) => port),
  Effect.scoped,
);

const prepareProject = Effect.fnUntraced(function* (
  root: string,
  project: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  for (const entry of [
    "convex",
    "src",
    "next.config.ts",
    "package.json",
    "tsconfig.json",
  ]) {
    yield* fs.copy(path.join(root, entry), path.join(project, entry));
  }
  yield* fs.symlink(
    path.join(root, "node_modules"),
    path.join(project, "node_modules"),
  );
  yield* fs.copy(
    path.join(root, "tests/e2e/fixtures/resend"),
    path.join(project, "convex/resend"),
  );
  yield* fs.makeDirectory(path.join(project, "fixtures"));
  yield* fs.writeFileString(
    path.join(project, "fixtures/stocks.json"),
    JSON.stringify(testStocks),
  );
  const configPath = path.join(project, "convex/convex.config.ts");
  const config = yield* fs.readFileString(configPath);
  const withTestSender = config.replace(
    '"@convex-dev/resend/convex.config.js"',
    '"./resend/convex.config"',
  );
  if (config === withTestSender) {
    return yield* new TestRunnerError({
      message: "Could not replace Resend in the isolated Convex project.",
    });
  }
  yield* fs.writeFileString(configPath, withTestSender);
});

const loopbackUrl = Schema.String.check(
  Schema.isPattern(/^http:\/\/127\.0\.0\.1:\d+$/),
);
const localUrls = Config.all({
  NEXT_PUBLIC_CONVEX_URL: Config.schema(loopbackUrl, "NEXT_PUBLIC_CONVEX_URL"),
  NEXT_PUBLIC_CONVEX_SITE_URL: Config.schema(
    loopbackUrl,
    "NEXT_PUBLIC_CONVEX_SITE_URL",
  ),
});

const getLocalUrls = Effect.fnUntraced(function* (
  envFile: string,
  deployment: string,
) {
  const provider = yield* ConfigProvider.fromDotEnv({ path: envFile }).pipe(
    Effect.catchIf(
      (error) => error.reason._tag === "NotFound",
      () => Effect.succeed(undefined),
    ),
  );
  if (!provider) return;

  const config = Config.all({
    deployment: Config.Literal(deployment, "CONVEX_DEPLOYMENT"),
    urls: localUrls,
  });
  const deploymentConfig = yield* Config.option(config)
    .parse(provider)
    .pipe(
      Effect.mapError(
        () =>
          new TestRunnerError({
            message:
              "Browser tests require a fresh anonymous Convex deployment with local URLs.",
          }),
      ),
    );
  return Option.getOrUndefined(deploymentConfig)?.urls;
});

const program = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const childEnv = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        ([name]) => !/^(CONVEX_|NEXT_PUBLIC_CONVEX_)/.test(name),
      ),
    ),
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const root = yield* path.fromFileUrl(new URL("../", import.meta.url));
  const scratch = path.join(root, ".e2e");
  const convexCli = yield* path.fromFileUrl(
    new URL(
      convexPackage.bin.convex,
      import.meta.resolve("convex/package.json"),
    ),
  );
  const playwrightCli = yield* path.fromFileUrl(
    new URL(import.meta.resolve("@playwright/test/cli")),
  );

  yield* fs.makeDirectory(scratch, { recursive: true });
  const project = yield* fs.makeTempDirectoryScoped({
    directory: scratch,
    prefix: "firefly-auth-",
  });
  yield* Effect.uninterruptible(prepareProject(root, project));
  const port = yield* allocateAppPort;
  const appUrl = `http://localhost:${port}`;
  const deployment = `anonymous:anonymous-${path.basename(project)}`;
  const envFile = path.join(project, ".env.local");
  const settingsFile = path.join(project, ".env.e2e");
  const testSettings = {
    SITE_URL: appUrl,
    RESEND_KEY: "re_local_test",
    SENDER_EMAIL: "auth@example.test",
    SENDER_NAME: "Firefly Test",
  } satisfies ObjectType<typeof convexEnvSchema>;
  yield* Effect.uninterruptible(
    fs.writeFileString(
      settingsFile,
      Object.entries(testSettings)
        .map(([name, value]) => `${name}=${value}\n`)
        .join(""),
    ),
  );

  const convex = yield* spawner.spawn(
    nodeCommand(
      convexCli,
      ["dev", "--typecheck", "disable", "--tail-logs", "disable"],
      { cwd: project, env: childEnv, forceKillAfter: "5 seconds" },
    ),
  );
  const urls = yield* waitFor(
    "local deployment configuration",
    convex,
    getLocalUrls(envFile, deployment),
  );
  yield* run(
    "Convex environment setup",
    nodeCommand(
      convexCli,
      ["env", "set", "--env-file", envFile, "--from-file", settingsFile],
      { cwd: project, env: childEnv },
    ),
  );
  const isAuthenticated = makeFunctionReference<"query">(
    "auth:isAuthenticated",
  );
  const probeAuth = Effect.tryPromise((signal) => {
    const client = new ConvexHttpClient(urls.NEXT_PUBLIC_CONVEX_URL, {
      fetch: (input, init) => fetch(input, { ...init, signal }),
    });
    return client.query(isAuthenticated, {});
  }).pipe(
    Effect.as(true),
    Effect.orElseSucceed(() => undefined),
  );
  yield* waitFor("deployed auth functions", convex, probeAuth);

  yield* run(
    "Stock catalog setup",
    nodeCommand(convexCli, ["run", "stockSync:sync", "--env-file", envFile], {
      cwd: project,
      env: childEnv,
    }),
  );

  yield* run(
    "Playwright",
    nodeCommand(playwrightCli, ["test", ...process.argv.slice(2)], {
      cwd: root,
      env: {
        ...childEnv,
        ...urls,
        E2E_APP_URL: appUrl,
        E2E_PROJECT_DIR: project,
      },
    }),
  );
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer));

NodeRuntime.runMain(program);
