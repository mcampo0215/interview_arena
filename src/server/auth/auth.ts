import { INITIAL_RATING } from "@/lib/rank";
import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { displayNameSchema, handleSchema } from "@/lib/validation/profile";
import { prisma } from "@/server/db/client";
import { env } from "@/server/env";

function firstIssue(result: { success: false; error: { issues: { message: string }[] } }): string {
  return result.error.issues[0]?.message ?? "Invalid value.";
}

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [new URL(env.BETTER_AUTH_URL).origin],
  database: prismaAdapter(prisma, { provider: "postgresql", transaction: true }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
    // Off until an email provider is approved; verification and reset need outbound email.
    requireEmailVerification: false,
  },
  user: {
    additionalFields: {
      // Chosen at sign-up; the update hook below makes it immutable afterwards.
      handle: { type: "string", required: true, input: true, unique: true },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60 * 60, max: 20 },
    },
  },
  advanced: {
    useSecureCookies: env.BETTER_AUTH_URL.startsWith("https://"),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const handle = handleSchema.safeParse(user.handle);
          if (!handle.success) throw new APIError("BAD_REQUEST", { message: firstIssue(handle) });
          const name = displayNameSchema.safeParse(user.name);
          if (!name.success) throw new APIError("BAD_REQUEST", { message: firstIssue(name) });
          // Friendly pre-check; the unique index still guarantees correctness under races.
          const taken = await prisma.user.findUnique({ where: { handle: handle.data }, select: { id: true } });
          if (taken) throw new APIError("BAD_REQUEST", { message: "That handle is already taken." });
          return { data: { ...user, handle: handle.data, name: name.data } };
        },
        after: async (user) => {
          await prisma.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, rating: INITIAL_RATING }, update: {} });
        },
      },
      update: {
        before: async (data) => {
          // Handles are permanent. Returned data is merged into the update, so omitting the key is not enough.
          if ("handle" in data && data.handle !== undefined) {
            throw new APIError("BAD_REQUEST", { message: "Handles cannot be changed." });
          }
          if (typeof data.name === "string") {
            const name = displayNameSchema.safeParse(data.name);
            if (!name.success) throw new APIError("BAD_REQUEST", { message: firstIssue(name) });
            return { data: { ...data, name: name.data } };
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
