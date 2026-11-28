import { auth } from "@/features/auth/lib/server-auth";

export const POST = auth.convexProxyHandler;
