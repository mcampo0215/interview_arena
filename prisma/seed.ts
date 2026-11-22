import { existsSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedProblems } from "./problem-seed";

// Usage: npm.cmd run db:seed (or `prisma db seed`). Respects an already-set DATABASE_URL (tests point it at the test DB).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set. See .env.example.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

seedProblems(prisma)
  .then(({ upserted, suitesRewritten }) => {
    console.log(`[seed] ${upserted} problems upserted; ${suitesRewritten} test suites written.`);
  })
  .catch((error: unknown) => {
    console.error("[seed] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
