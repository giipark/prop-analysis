import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { getDb } from "@/modules/database/client";
import { serverEnv } from "@/modules/database/env";
import * as authSchema from "@/modules/database/schema/auth";

export const auth = betterAuth({
  appName: "Prop Analysis Admin",
  baseURL: serverEnv.BETTER_AUTH_URL,
  secret: serverEnv.BETTER_AUTH_SECRET,
  database: drizzleAdapter(getDb(), { provider: "pg", schema: authSchema }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 12,
  },
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
  plugins: [admin()],
});

export type AuthSession = typeof auth.$Infer.Session;
