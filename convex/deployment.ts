import { env } from "./_generated/server";

export const isLocalDeployment = ["127.0.0.1", "localhost", "[::1]"].includes(
  new URL(env.CONVEX_CLOUD_URL).hostname,
);
