import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const INVITE_HEADER = "x-invite-code";

// Vercel : chaque preview (branche dev…) a sa propre URL, on les autorise toutes.
const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter(Boolean)
  .map((host) => `https://${host}`);

const devOrigins = process.env.NODE_ENV === "development" ? ["http://localhost:*", "http://127.0.0.1:*"] : [];

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || undefined,
  trustedOrigins: [...vercelOrigins, ...devOrigins],
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 jours : on reste connecté à la salle
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  hooks: {
    // Inscription protégée par un code d'invitation (si SIGNUP_CODE est défini)
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const expected = process.env.SIGNUP_CODE;
      if (!expected) return;
      const given = ctx.headers?.get(INVITE_HEADER);
      if (given?.trim() !== expected) {
        throw new APIError("FORBIDDEN", { message: "Code d'invitation invalide" });
      }
    }),
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
