import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { publicEnvSchema } from "./public-env-schema.mts";

export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]),
  },
  client: publicEnvSchema,
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL,
  },
});
