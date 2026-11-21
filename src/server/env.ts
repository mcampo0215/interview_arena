import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgresql:// URL"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url("BETTER_AUTH_URL must be an absolute URL"),
  /** Source-code retention for submissions (used from Phase 3). */
  SOURCE_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
});

export type ServerEnv = z.infer<typeof envSchema>;

function loadEnv(): ServerEnv {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    // Report variable names and rules only; never echo values.
    const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid server environment. Copy .env.example to .env.local and fill it in.\n${problems}`);
  }
  return parsed.data;
}

export const env = loadEnv();
