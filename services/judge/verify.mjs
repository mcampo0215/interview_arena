// Actual isolated execution of all authored suites. Writes metadata-only local proof.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { broker, compareOutput } from "./bridge.mjs";
const security = spawnSync(process.execPath, ["services/judge/security-check.mjs"], { stdio: "inherit", windowsHide: true });
if (security.status !== 0) throw new Error("Sandbox security checks failed.");
const health = await broker({ operation: "health" });
const exported = spawnSync("python", ["-m", "judge.authoring.export_reference_sources"], { encoding: "utf8", windowsHide: true, maxBuffer: 1024 * 1024 });
if (exported.status !== 0) throw new Error("Cannot export authored reference sources.");
const sources = JSON.parse(exported.stdout);
let count = 0;
let maximumMs = 0;
for (const name of readdirSync("judge/suites").filter((f) => f.endsWith(".json")).sort()) {
  const suite = JSON.parse(readFileSync("judge/suites/" + name, "utf8"));
  for (const test of [...suite.samples, ...suite.hidden]) {
    const result = await broker({ operation: "execute", runtimeVersion: health.runtimeVersion, policy: health.policy, code: sources[suite.slug], args: test.args,
      entryPoint: suite.entryPoint, argTypes: suite.argTypes, argOrder: suite.argOrder, returnType: suite.returnType });
    assert.equal(result.runtimeVersion, health.runtimeVersion, "Runtime changed");
    assert.equal(result.kind, "result", suite.slug + ": reference execution failed (private details withheld)");
    assert.equal(await compareOutput({ comparator: suite.comparator, args: test.args, expected: test.expected, actualJson: result.actualJson }), true,
      suite.slug + ": comparison failed (private details withheld)");
    assert.ok(result.timeMs > 0 && result.memoryBytes > 0, "Kernel resource accounting must be observable");
    maximumMs = Math.max(maximumMs, result.timeMs ?? 0);
    count++;
  }
  console.log("PASS sandbox suite " + suite.slug + " (" + (suite.samples.length + suite.hidden.length) + " cases)");
}
const hash = (file) => createHash("sha256").update(readFileSync(file)).digest("hex");
mkdirSync(".judge", { recursive: true });
writeFileSync(".judge/verification.json", JSON.stringify({
  ...health, verifiedAt: new Date().toISOString(), suites: 18, cases: count, maximumCaseCpuMs: maximumMs,
  securityHash: hash("services/judge/security-check.mjs"), verifierHash: hash("services/judge/verify.mjs"),
  suitesHash: createHash("sha256").update(readdirSync("judge/suites").filter((f) => f.endsWith(".json")).sort().map((f) => readFileSync("judge/suites/" + f, "utf8")).join("")).digest("hex"),
}, null, 2) + "\n");
console.log("Verified all " + count + " cases in actual gVisor sandboxes. Proof saved locally; web gate remains disabled.");


