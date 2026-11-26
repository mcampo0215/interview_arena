import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const child = spawn(process.execPath, ["--conditions=react-server", "--import", "tsx", "services/realtime/main.ts"],
  { stdio: "inherit", windowsHide: true, env: process.env });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
child.on("error", () => { console.error("[realtime] could not start"); process.exitCode = 1; });
