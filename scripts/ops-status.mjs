import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
if (process.argv.length > 2) { console.error("Usage: node scripts/ops-status.mjs"); process.exit(2); }
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const program = "import {getOperationalStatus} from './src/server/services/operations.ts'; import {prisma} from './src/server/db/client.ts'; try {console.log(JSON.stringify(await getOperationalStatus(),null,2));} catch {console.error('[ops] Status unavailable; check local database access.'); process.exitCode=1;} finally {await prisma.$disconnect();}";
const child = spawn(process.execPath, ["--conditions=react-server","--import","tsx","--input-type=module","-e",program],
  { stdio: "inherit", windowsHide: true, env: process.env });
child.on("exit", code => { process.exitCode = code ?? 1; });
child.on("error", () => { console.error("[ops] Could not start local status reader."); process.exitCode = 1; });
