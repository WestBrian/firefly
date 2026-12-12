import { z } from "zod";

export const publicEnvSchema = {
  NEXT_PUBLIC_CONVEX_URL: z.url({ protocol: /^https?$/ }),
};
