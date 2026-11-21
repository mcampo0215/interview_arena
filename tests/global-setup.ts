import { execSync } from "node:child_process";
import { switchToTestDatabase } from "./test-env";

/** Applies committed migrations to the test database once per run. */
export default function setup() {
  const url = switchToTestDatabase();
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, DATABASE_URL: url } });
}
