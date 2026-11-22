import { execSync } from "node:child_process";
import { switchToTestDatabase } from "./test-env";

/** Applies committed migrations and seeds the problem catalog in the test database once per run. */
export default function setup() {
  const url = switchToTestDatabase();
  const env = { ...process.env, DATABASE_URL: url };
  execSync("npx prisma migrate deploy", { stdio: "pipe", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "pipe", env });
}
