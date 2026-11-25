import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { env } from "@/server/env";

// One client per schema per process, reused across dev hot reloads and shared by page and route bundles.
// Keying on the generated field lists means a `prisma generate` after a schema change gets a fresh client
// instead of a cached one that lacks the new models.
const schemaKey = "utc:" + JSON.stringify(
  Object.entries(Prisma)
    .filter(([name]) => name.endsWith("ScalarFieldEnum"))
    .sort(([a], [b]) => a.localeCompare(b)),
);
const globalForPrisma = globalThis as unknown as { prismaClients?: Map<string, PrismaClient> };
const clients = (globalForPrisma.prismaClients ??= new Map());

// Prisma/pg serializes dates without an offset; UTC sessions keep timestamptz writes and SQL lease clocks aligned.
export const prisma: PrismaClient =
  clients.get(schemaKey) ?? new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL, options: "-c timezone=UTC" }) });

if (process.env.NODE_ENV !== "production") clients.set(schemaKey, prisma);

/** True for errors that mean the database is unreachable (e.g. WSL/PostgreSQL stopped). */
export function isDatabaseUnavailable(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message} ${String((error as { code?: unknown }).code ?? "")}` : "";
  return /ECONNREFUSED|P1001|Can't reach database|connect ETIMEDOUT/i.test(text);
}
