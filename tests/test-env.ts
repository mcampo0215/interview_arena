import { existsSync } from "node:fs";

/** Loads .env.local and points DATABASE_URL at the isolated test database. Never touches the dev database. */
export function switchToTestDatabase(): string {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) throw new Error("TEST_DATABASE_URL is not set. See .env.example.");
  if (!new URL(testUrl).pathname.includes("test")) {
    throw new Error("Refusing to run: the TEST_DATABASE_URL database name must contain 'test' (tests truncate every table).");
  }
  process.env.DATABASE_URL = testUrl;
  return testUrl;
}
