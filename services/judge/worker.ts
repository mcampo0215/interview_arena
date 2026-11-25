import { Pool } from "pg";
import { z } from "zod";
import { broker, compareOutput } from "./bridge.mjs";
import { prisma } from "@/server/db/client";
import { claimJob, finalizeJob, recoverExpiredJobs, renewLease, purgeExpiredSources } from "@/server/services/judge-queue";
import type { SampleResult, Verdict } from "@/lib/validation/submission";

const jsonValue: z.ZodType<unknown> = z.lazy(() => z.union([z.null(), z.boolean(), z.number(), z.string(), z.array(jsonValue), z.record(z.string(), jsonValue)]));
const caseSchema = z.object({ args: z.record(z.string(), jsonValue), expected: jsonValue });
const suiteSchema = z.object({
  entryPoint: z.string(), argOrder: z.array(z.string()), argTypes: z.record(z.string(), z.literal("tree")),
  returnType: z.enum(["json", "node_or_int"]), comparator: z.object({ type: z.enum(["exact", "float_list", "ticket_pair"]), tolerance: z.number().optional() }),
  timeLimitMs: z.literal(2000), memoryLimitMb: z.literal(256), samples: z.array(caseSchema), hidden: z.array(caseSchema),
});
const healthSchema = z.object({ runtimeVersion: z.string().regex(/^[a-f0-9]{64}$/), policy: z.literal("gvisor-python-v1") });
const outputSchema = z.object({
  kind: z.enum(["result", "compile_error", "runtime_error", "time_limit", "memory_limit", "internal_error"]),
  runtimeVersion: z.string(), policy: z.string(), actualJson: z.string().max(1048576).optional(),
  stdout: z.string().max(65536).optional(), stderr: z.string().max(65536).optional(),
  line: z.number().int().positive().max(100000).nullable().optional(), column: z.number().int().nonnegative().max(100000).nullable().optional(),
  timeMs: z.number().nonnegative().optional(),
});
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function boundedText(value: string | undefined, bytes: number): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "");
  return Buffer.from(cleaned).subarray(0, bytes - 4).toString("utf8");
}
let stopping = false;
for (const event of ["SIGINT", "SIGTERM"] as const) process.on(event, () => { stopping = true; });
async function main() {
  const lockPool = new Pool({ connectionString: process.env.DATABASE_URL, options: "-c timezone=UTC", max: 1 });
  lockPool.on("error", () => { stopping = true; });
  const lock = await lockPool.connect();
  lock.on("error", () => { stopping = true; });
  try {
    if (!(await lock.query("SELECT pg_try_advisory_lock(739421, 2) AS acquired")).rows[0].acquired) {
      throw new Error("Another judge worker holds the execution slot.");
    }
    const health = healthSchema.parse(await broker({ operation: "health" }));
    const gate = await prisma.judgeControl.findUnique({ where: { id: "local" } });
    if (!gate?.enabled || gate.runtimeVersion !== health.runtimeVersion || gate.policyVersion !== health.policy) {
      throw new Error("Judge is not activated for this verified runtime.");
    }
    // Broker health is serialized after execution and mandatory cleanup.
    await recoverExpiredJobs();
    let lastPurge = 0;
    console.log("[judge] worker ready");
    while (!stopping) {
      await prisma.judgeControl.update({ where: { id: "local" }, data: { heartbeatAt: new Date() } });
      if (Date.now() - lastPurge > 60_000) { await purgeExpiredSources(); lastPurge = Date.now(); }
      const activeGate = await prisma.judgeControl.findUnique({ where: { id: "local" } });
      if (!activeGate?.enabled || activeGate.runtimeVersion !== health.runtimeVersion || activeGate.policyVersion !== health.policy) break;
      const job = await claimJob(health.runtimeVersion, health.policy);
      if (!job) {
        // A predecessor's lease can expire after startup while this worker has no claimable jobs.
        const idleHealth = healthSchema.parse(await broker({ operation: "health" }));
        if (idleHealth.runtimeVersion !== health.runtimeVersion || idleHealth.policy !== health.policy) throw new Error("Runtime changed; worker stopped.");
        await recoverExpiredJobs();
        await sleep(500);
        continue;
      }
      const { submission, token } = job;
      let verdict: Verdict = "internal_error";
      const samples: SampleResult[] = [];
      let leaseHealthy = true;
      let renewing = false;
      const renewal = setInterval(() => {
        if (renewing) return;
        renewing = true;
        void Promise.all([
          renewLease(submission.id, token),
          prisma.judgeControl.update({ where: { id: "local" }, data: { heartbeatAt: new Date() } }),
        ]).then(([ok]) => { if (!ok) leaseHealthy = false; })
          .catch(() => { leaseHealthy = false; }).finally(() => { renewing = false; });
      }, 5000);
      try {
        const suite = suiteSchema.parse(submission.suite.payload);
        if (!job.compatible || !submission.source || submission.source.expiresAt <= new Date()) throw new Error("Unavailable immutable execution input.");
        const cases = [...suite.samples.map((test, ordinal) => ({ test, ordinal, sample: true })),
          ...(submission.mode === "submit" ? suite.hidden.map((test, ordinal) => ({ test, ordinal, sample: false })) : [])];
        verdict = "accepted";
        let totalCpuMs = 0;
        const started = Date.now();
        for (const { test, ordinal, sample } of cases) {
          if (!leaseHealthy || stopping || !(await renewLease(submission.id, token))) throw new Error("Lost lease.");
          if (Date.now() - started > 180_000 || totalCpuMs > 60_000) { verdict = "time_limit"; break; }
          const result = outputSchema.parse(await broker({ operation: "execute", runtimeVersion: submission.runtimeVersion, policy: submission.policyVersion, code: submission.source.code,
            args: test.args, argTypes: suite.argTypes, argOrder: suite.argOrder, entryPoint: suite.entryPoint, returnType: suite.returnType }));
          if (result.runtimeVersion !== submission.runtimeVersion || result.policy !== submission.policyVersion) throw new Error("Runtime changed.");
          totalCpuMs += result.timeMs ?? 0;
          if (totalCpuMs > 60_000 || Date.now() - started > 180_000) { verdict = "time_limit"; break; }
          let outcome: Verdict;
          if (result.kind === "result") {
            if (result.actualJson === undefined) throw new Error("Missing result.");
            const passed = await compareOutput({ comparator: suite.comparator, args: test.args, expected: test.expected, actualJson: result.actualJson });
            if (typeof passed !== "boolean") throw new Error("Comparator protocol failure.");
            outcome = passed ? "accepted" : "wrong_answer";
          } else outcome = result.kind;
          if (sample) {
            samples.push({ ordinal, outcome,
              actual: boundedText(result.actualJson, 16384),
              diagnostic: outcome === "compile_error" ? "Python syntax error" + (result.line ? " at line " + result.line : "") + "."
                : outcome === "runtime_error" ? "User code failed or exceeded the output limit." : null,
              stdout: boundedText(result.stdout, 8192), stderr: boundedText(result.stderr, 8192) });
          }
          if (outcome !== "accepted" && verdict === "accepted") verdict = outcome;
          if (outcome === "internal_error") throw new Error("Execution infrastructure failure.");
          // Collect all public samples; hidden failures disclose no additional detail.
          if (!sample && outcome !== "accepted") break;
        }
      } catch {
        verdict = "internal_error"; // Never log source, payloads, comparator data, or raw errors.
      } finally {
        clearInterval(renewal);
        while (renewing) await sleep(10);
      }
      if (leaseHealthy) {
        await finalizeJob(submission.id, token, verdict, samples);
        console.log("[judge] processed " + submission.id + " " + verdict);
      }
      // Do not recover or admit new execution until the broker confirms prior cleanup.
      const currentHealth = healthSchema.parse(await broker({ operation: "health" }));
      if (currentHealth.runtimeVersion !== health.runtimeVersion || currentHealth.policy !== health.policy) throw new Error("Runtime changed; worker stopped.");
      await recoverExpiredJobs();
    }
  } finally {
    lock.release();
    await lockPool.end();
    await prisma.$disconnect();
  }


}
void main().catch(() => { console.error("[judge] worker stopped; verify activation, database role and broker health."); process.exitCode = 1; });
