import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.JUDGE_DATABASE_URL) throw new Error("JUDGE_DATABASE_URL is required; use the dedicated least-privilege worker role.");
const child = spawn(process.execPath, ["--conditions=react-server", "--import", "tsx", "services/judge/worker.ts"],
  { stdio: "inherit", windowsHide: true, env: { ...process.env, DATABASE_URL: process.env.JUDGE_DATABASE_URL } });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
child.on("error", () => { console.error("[judge] worker could not start"); process.exitCode = 1; });
