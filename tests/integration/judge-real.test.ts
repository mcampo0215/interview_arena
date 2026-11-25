import { afterEach, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { Pool } from "pg";
import { POST } from "@/app/api/v1/submissions/route";
import { GET } from "@/app/api/v1/submissions/[id]/route";
import { prisma } from "@/server/db/client";
import { Client, ORIGIN, resetUsers } from "../helpers/client";
import { broker } from "../../services/judge/bridge.mjs";
import type { SubmissionDTO } from "@/lib/validation/submission";
import { randomUUID } from "node:crypto";
import { claimJob } from "@/server/services/judge-queue";
let child: ChildProcess | undefined;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
afterEach(async () => {
  if (child && child.exitCode === null) {
    child.kill("SIGTERM");
    for (let i = 0; i < 30 && child.exitCode === null; i++) await pause(100);
    if (child.exitCode === null) child.kill();
  }
  child = undefined;
});
describe.skipIf(process.env.JUDGE_REAL_TESTS !== "1")("actual sandbox API/worker integration", () => {
  it("judges real code for two independent sessions with restricted worker privileges and hidden-output secrecy", async () => {
    await resetUsers();
    const health = await broker({ operation: "health" }) as { runtimeVersion: string; policy: string };
    await prisma.judgeControl.upsert({ where: { id: "local" }, create: {
      id: "local", enabled: true, runtimeVersion: health.runtimeVersion, policyVersion: health.policy,
    }, update: { enabled: true, runtimeVersion: health.runtimeVersion, policyVersion: health.policy, heartbeatAt: null } });
    const url = new URL(process.env.JUDGE_DATABASE_URL!);
    url.pathname = new URL(process.env.TEST_DATABASE_URL!).pathname;
    const restricted = new Pool({ connectionString: url.toString(), options: "-c timezone=UTC" });
    try {
      await expect(restricted.query('SELECT 1 FROM "session" LIMIT 1')).rejects.toThrow();
      await expect(restricted.query('UPDATE judge_control SET enabled = false')).rejects.toThrow();
    } finally { await restricted.end(); }
    let workerErrors = false;
    child = spawn(process.execPath, ["--conditions=react-server", "--import", "tsx", "services/judge/worker.ts"], {
      env: { ...process.env, DATABASE_URL: url.toString() }, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout?.on("data", () => {});
    child.stderr?.on("data", () => { workerErrors = true; });
    for (let i = 0; i < 50; i++) {
      if ((await prisma.judgeControl.findUniqueOrThrow({ where: { id: "local" } })).heartbeatAt) break;
      await pause(100);
    }
    expect(workerErrors, "Worker must start without errors").toBe(false);
    expect((await prisma.judgeControl.findUniqueOrThrow({ where: { id: "local" } })).heartbeatAt).not.toBeNull();
    const ada = new Client(); const bob = new Client();
    await ada.signUp("ada"); await bob.signUp("bob");
    async function judge(code: string, mode = "submit") {
      const response = await POST(ada.request("/api/v1/submissions", { method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify({ slug: "ticket-pair-budget", language: "python", code, mode, idempotencyKey: randomUUID() }) }));
      expect(response.status).toBe(202);
      const { id } = await response.json() as { id: string };
      expect((await GET(bob.request("/api/v1/submissions/" + id), { params: Promise.resolve({ id }) })).status).toBe(404);
      for (let i = 0; i < 300; i++) {
        const result = await GET(ada.request("/api/v1/submissions/" + id), { params: Promise.resolve({ id }) });
        const dto = await result.json() as SubmissionDTO;
        if (dto.status === "done") return dto;
        await pause(100);
      }
      throw new Error("Real judge did not finish within the test deadline.");
    }
    const correct = "def ticket_pair(prices, budget):\n seen={}\n for j,p in enumerate(prices):\n  if budget-p in seen: return [seen[budget-p],j]\n  seen.setdefault(p,j)";
    expect((await judge(correct, "run")).verdict).toBe("accepted");
    expect(await prisma.userProblemProgress.count()).toBe(0);
    expect((await judge("def ticket_pair(prices,budget): return [-1,-1]")).verdict).toBe("wrong_answer");
    expect((await judge("def ticket_pair(:")).verdict).toBe("compile_error");
    expect((await judge("def ticket_pair(prices,budget):\n while True: pass")).verdict).toBe("time_limit");
    expect((await judge("def ticket_pair(prices,budget): return bytearray(400*1024*1024)")).verdict).toBe("memory_limit");
    expect((await judge("def ticket_pair(prices,budget): raise ValueError('user error')")).verdict).toBe("runtime_error");
    const result = await judge(correct.replace(" seen={}", " print(prices[:2])\n seen={}"));
    expect(result.verdict).toBe("accepted");
    expect(result.samples.map((sample) => sample.stdout?.trim())).toEqual(["[12, 7]", "[5, 5]"]);
    const text = JSON.stringify(result);
    const hidden = await prisma.testCase.findMany({ where: { isSample: false, problem: { slug: "ticket-pair-budget" } } });
    for (const test of hidden) {
      for (const value of Object.values(test.args as Record<string, unknown>)) {
        const marker = JSON.stringify(value);
        if (marker.length > 50) expect(text).not.toContain(marker);
      }
    }
    expect(Object.keys(result).sort()).toEqual(["finishedAt","id","mode","receivedAt","samples","startedAt","status","verdict"]);
    const progress = await prisma.userProblemProgress.findFirstOrThrow();
    expect(progress.status).toBe("solved"); expect(progress.attempts).toBe(6);
    const bobId = (await prisma.user.findUniqueOrThrow({ where: { handle: "bob" } })).id;
    expect(await prisma.userProblemProgress.count({ where: { userId: bobId } })).toBe(0);
  }, 120_000);

  it("recovers an orphan whose lease expires after a replacement worker starts idle", async () => {
    await resetUsers();
    const health = await broker({ operation: "health" }) as { runtimeVersion: string; policy: string };
    await prisma.judgeControl.upsert({ where: { id: "local" }, create: {
      id: "local", enabled: true, runtimeVersion: health.runtimeVersion, policyVersion: health.policy, heartbeatAt: new Date(),
    }, update: { enabled: true, runtimeVersion: health.runtimeVersion, policyVersion: health.policy, heartbeatAt: new Date() } });
    const ada = new Client(); await ada.signUp("ada");
    const response = await POST(ada.request("/api/v1/submissions", { method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ slug: "ticket-pair-budget", language: "python",
        code: "def ticket_pair(prices,budget): return [-1,-1]", mode: "run", idempotencyKey: randomUUID() }) }));
    expect(response.status).toBe(202);
    const { id } = await response.json() as { id: string };
    // Controlled crash fixture: a worker claimed the job, then died before launching Python.
    const abandoned = await claimJob(health.runtimeVersion, health.policy);
    expect(abandoned?.submission.id).toBe(id);
    const expiry = new Date(Date.now() + 5000);
    await prisma.submissionJob.update({ where: { submissionId: id }, data: { leaseUntil: expiry } });
    await prisma.judgeControl.update({ where: { id: "local" }, data: { heartbeatAt: null } });
    const url = new URL(process.env.JUDGE_DATABASE_URL!);
    url.pathname = new URL(process.env.TEST_DATABASE_URL!).pathname;
    child = spawn(process.execPath, ["--conditions=react-server", "--import", "tsx", "services/judge/worker.ts"], {
      env: { ...process.env, DATABASE_URL: url.toString() }, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout?.on("data", () => {}); child.stderr?.on("data", () => {});
    for (let i = 0; i < 40; i++) {
      if ((await prisma.judgeControl.findUniqueOrThrow({ where: { id: "local" } })).heartbeatAt) break;
      await pause(100);
    }
    expect((await prisma.judgeControl.findUniqueOrThrow({ where: { id: "local" } })).heartbeatAt).not.toBeNull();
    expect(Date.now()).toBeLessThan(expiry.getTime());
    for (let i = 0; i < 200; i++) {
      const result = await prisma.submission.findUniqueOrThrow({ where: { id } });
      if (result.status === "done") {
        expect(result.verdict).toBe("wrong_answer");
        expect((await prisma.submissionJob.findUniqueOrThrow({ where: { submissionId: id } })).attempts).toBe(2);
        expect(await prisma.userProblemProgress.count()).toBe(0);
        return;
      }
      await pause(100);
    }
    throw new Error("Idle lease recovery did not complete.");
  }, 45_000);
});
