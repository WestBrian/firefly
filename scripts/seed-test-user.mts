import { NodeRuntime, NodeServices } from "@effect/platform-node";
import convexPackage from "convex/package.json" with { type: "json" };
import { Console, Effect, FileSystem, Path, Schema, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

class SeedError extends Schema.TaggedError<SeedError>()("SeedError", {
  message: Schema.String,
}) {}

const SeedAccount = Schema.Struct({
  userId: Schema.String,
  email: Schema.String,
  password: Schema.String,
  created: Schema.Boolean,
  emailAttached: Schema.Boolean,
});
type SeedAccount = typeof SeedAccount.Type;

const nodeCommand = (
  script: string,
  args: readonly string[],
  options: Pick<ChildProcess.CommandOptions, "cwd" | "stdout" | "stderr"> = {},
) =>
  ChildProcess.make(process.execPath, [script, ...args], {
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
    killSignal: "SIGINT",
    ...options,
  });

const runConvex = Effect.fnUntraced(function* (
  convexCli: string,
  root: string,
  args: readonly string[],
) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const handle = yield* spawner.spawn(
    nodeCommand(convexCli, args, {
      cwd: root,
      stdout: "pipe",
      stderr: "inherit",
    }),
  );
  const [chunks, code] = yield* Effect.all(
    [Stream.runCollect(handle.stdout), handle.exitCode],
    { concurrency: 2 },
  );
  const stdout = Buffer.concat(Array.from(chunks)).toString("utf8");
  if (code !== 0) {
    return yield* new SeedError({
      message: `convex ${args.join(" ")} exited with ${code}.`,
    });
  }
  return stdout;
});

const ensureTestUser = Effect.fnUntraced(function* (
  convexCli: string,
  root: string,
) {
  const stdout = yield* runConvex(convexCli, root, [
    "run",
    "seed:ensureTestUser",
    "{}",
  ]);
  const json = yield* Effect.try({
    try: () => JSON.parse(stdout) as unknown,
    catch: (error) =>
      new SeedError({
        message: `seed:ensureTestUser returned non-JSON. ${String(error)}`,
      }),
  });
  return yield* Schema.decodeUnknownEffect(SeedAccount)(json).pipe(
    Effect.mapError(
      (error) =>
        new SeedError({
          message: `Could not parse seed:ensureTestUser output. ${String(error)}`,
        }),
    ),
  );
});

const importVerifiedEmail = Effect.fnUntraced(function* (
  convexCli: string,
  root: string,
  account: SeedAccount,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const dir = yield* fs.makeTempDirectoryScoped({
    directory: path.join(root, ".seed"),
    prefix: "verified-email-",
  });
  const file = path.join(dir, "verifiedEmails.jsonl");
  yield* fs.writeFileString(
    file,
    `${JSON.stringify({
      email: account.email,
      normalizedEmail: account.email.toLowerCase().normalize("NFC"),
      userId: account.userId,
      isPrimary: true,
    })}\n`,
  );
  yield* runConvex(convexCli, root, [
    "import",
    "--component",
    "authEmail",
    "--table",
    "verifiedEmails",
    "--append",
    file,
  ]);
});

const program = Effect.gen(function* () {
  const path = yield* Path.Path;
  const fs = yield* FileSystem.FileSystem;
  const root = yield* path.fromFileUrl(new URL("../", import.meta.url));
  const convexCli = yield* path.fromFileUrl(
    new URL(
      convexPackage.bin.convex,
      import.meta.resolve("convex/package.json"),
    ),
  );
  yield* fs.makeDirectory(path.join(root, ".seed"), { recursive: true });

  let account = yield* ensureTestUser(convexCli, root);
  if (!account.emailAttached) {
    yield* importVerifiedEmail(convexCli, root, account);
    account = yield* ensureTestUser(convexCli, root);
    if (!account.emailAttached) {
      return yield* new SeedError({
        message: "Verified email is still missing after import.",
      });
    }
  }

  yield* Console.log(`email=${account.email}`);
  yield* Console.log(`password=${account.password}`);
}).pipe(Effect.scoped, Effect.provide(NodeServices.layer));

NodeRuntime.runMain(program);
