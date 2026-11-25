// Explicit local activation only after actual sandbox verification and owner approval.
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { broker } from "../services/judge/bridge.mjs";
if (!process.argv.includes("--approved-local-activation")) throw new Error("Explicit local activation approval required.");
const listeners = spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
  "@(Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty LocalAddress) | ConvertTo-Json -Compress"],
  { windowsHide: true, encoding: "utf8" });
if (listeners.status !== 0) throw new Error("Cannot verify local listener binding.");
const decoded = listeners.stdout.trim() ? JSON.parse(listeners.stdout) : [];
const addresses = Array.isArray(decoded) ? decoded : [decoded];
if (addresses.some((address) => !["127.0.0.1","::1"].includes(address))) {
  throw new Error("Port 3000 is not loopback-only. Restart the existing app with npm.cmd run dev before local activation.");
}
const proof = JSON.parse(readFileSync(".judge/verification.json", "utf8"));
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
if (proof.securityHash !== hash("services/judge/security-check.mjs") || proof.verifierHash !== hash("services/judge/verify.mjs")) throw new Error("Verification scripts changed; rerun verification.");
const suitesHash = createHash("sha256").update(readdirSync("judge/suites").filter((f) => f.endsWith(".json")).sort().map((f) => readFileSync("judge/suites/" + f, "utf8")).join("")).digest("hex");
if (proof.suites !== 18 || proof.suitesHash !== suitesHash) throw new Error("Suite verification is stale.");
const health = await broker({ operation: "health" });
if (health.runtimeVersion !== proof.runtimeVersion || health.policy !== proof.policy) throw new Error("Runtime verification is stale.");
process.loadEnvFile(".env.local");
const source = `
import { prisma } from "./src/server/db/client.ts";
await prisma.judgeControl.upsert({ where: { id: "local" },
  create: { id: "local", enabled: true, runtimeVersion: "${health.runtimeVersion}", policyVersion: "${health.policy}" },
  update: { enabled: true, runtimeVersion: "${health.runtimeVersion}", policyVersion: "${health.policy}", heartbeatAt: null } });
await prisma.$disconnect();
`;
const result = spawnSync(process.execPath, ["--conditions=react-server","--import","tsx","--input-type=module","-e",source],
  { stdio: "inherit", windowsHide: true });
if (result.status !== 0) throw new Error("Activation failed.");
console.log("Local gate activated for the verified runtime. Start npm.cmd run judge:worker; stale/missing worker heartbeats reject new jobs.");
