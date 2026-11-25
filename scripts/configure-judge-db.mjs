// Review and explicitly approve before provisioning this least-privilege database role.
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
if (!process.argv.includes("--approved-system-setup")) throw new Error("Explicit database-role setup approval required.");
if (!existsSync(".env.local")) throw new Error(".env.local is required.");
process.loadEnvFile(".env.local");
if (process.env.JUDGE_DATABASE_URL || readFileSync(".env.local", "utf8").match(/^JUDGE_DATABASE_URL=/m)) throw new Error("Worker credentials already exist; refusing to rotate or overwrite them.");
const dev = new URL(process.env.DATABASE_URL);
const test = new URL(process.env.TEST_DATABASE_URL);
for (const url of [dev,test]) {
  if (!["localhost","127.0.0.1"].includes(url.hostname) || !/^\/[a-zA-Z0-9_]+$/.test(url.pathname)) throw new Error("Only the known local databases are supported.");
}
if (!test.pathname.includes("test")) throw new Error("Test database safety check failed.");
const password = randomBytes(32).toString("hex");
function sql(database, query) {
  const result = spawnSync("wsl.exe", ["-d","Ubuntu","-u","postgres","--cd","/","--exec","/usr/lib/postgresql/18/bin/psql",
    "--no-psqlrc","-w","-v","ON_ERROR_STOP=1","-d",database], { input: query, windowsHide: true, encoding: "utf8", maxBuffer: 1024 * 1024 });
  if (result.status !== 0) throw new Error("Database role setup stopped; inspect role state before retrying. Credentials were not printed.");
}
sql(dev.pathname.slice(1), "CREATE ROLE interview_arena_judge LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION PASSWORD '" + password + "';");
for (const url of [dev,test]) {
  sql(url.pathname.slice(1), `
GRANT CONNECT ON DATABASE "${url.pathname.slice(1)}" TO interview_arena_judge;
GRANT USAGE ON SCHEMA public TO interview_arena_judge;
GRANT SELECT ON submission, submission_source, submission_job, submission_sample_result, judge_suite, judge_control, user_problem_progress TO interview_arena_judge;
GRANT UPDATE ON submission, submission_job, user_problem_progress TO interview_arena_judge;
GRANT INSERT ON submission_sample_result, user_problem_progress TO interview_arena_judge;
GRANT UPDATE ("heartbeatAt") ON judge_control TO interview_arena_judge;
GRANT UPDATE (actual, diagnostic, stdout, stderr) ON submission_sample_result TO interview_arena_judge;
GRANT DELETE ON submission_source TO interview_arena_judge;
`);
}
dev.username = "interview_arena_judge";
dev.password = password;
appendFileSync(".env.local", "\n# Dedicated local judge worker role; never commit.\nJUDGE_DATABASE_URL=" + JSON.stringify(dev.toString()) + "\n");
console.log("Restricted worker role configured for dev/test. Credentials saved only in ignored .env.local; no web gate was enabled.");
