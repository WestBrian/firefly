import auth from "@convex-dev/auth/convex.config.js";
import authEmail from "@convex-dev/auth/components/email/convex.config.js";
import authPasskey from "@convex-dev/auth/components/passkey/convex.config.js";
import authPassword from "@convex-dev/auth/components/password/convex.config.js";
import authUsername from "@convex-dev/auth/components/username/convex.config.js";
import resend from "@convex-dev/resend/convex.config.js";
import { defineApp } from "convex/server";
import { convexEnvSchema } from "./env.schema.mts";

const app = defineApp({
  env: convexEnvSchema,
});

app.use(auth);
app.use(authEmail);
app.use(authPasskey);
app.use(authPassword);
app.use(authUsername);
app.use(resend);

export default app;
