import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { POST } from "@/app/api/v1/submissions/route";
import { GET } from "@/app/api/v1/submissions/[id]/route";
import { prisma } from "@/server/db/client";
import { claimJob, finalizeJob, recoverExpiredJobs, renewLease, purgeExpiredSources } from "@/server/services/judge-queue";
import { Client, ORIGIN, resetUsers } from "../helpers/client";
import type { SubmissionDTO } from "@/lib/validation/submission";
// Controlled verdict fixtures test queue transactions; real sandbox tests run separately.
beforeEach(async () => { await resetUsers(); await prisma.judgeControl.deleteMany(); });
const payload = (extra = {}) => ({ slug: "ticket-pair-budget", language: "python", code: "def ticket_pair(prices, budget): return [0,1]", mode: "submit", idempotencyKey: randomUUID(), ...extra });
const post = (client: Client, body: unknown, origin = ORIGIN) => POST(client.request("/api/v1/submissions", {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }));
const get = (client: Client, id: string) => GET(client.request("/api/v1/submissions/" + id), { params: Promise.resolve({ id }) });
async function ready() {
  await prisma.judgeControl.upsert({ where: { id: "local" }, create: {
    id: "local", enabled: true, runtimeVersion: "test-runtime", policyVersion: "test-policy", heartbeatAt: new Date(),
  }, update: { enabled: true, heartbeatAt: new Date() } });
}
async function player() { const user = new Client(); await user.signUp("ada"); return user; }
async function enqueue(client: Client, extra = {}) {
  const response = await post(client, payload(extra));
  expect(response.status).toBe(202);
  return (await response.json()) as { id: string; status: string };
}
describe("submission API", () => {
  it("requires authentication and origin before admitting source", async () => {
    const client = new Client();
    expect((await post(client, payload())).status).toBe(401);
    expect((await post(client, payload(), "https://evil.test")).status).toBe(403);
    expect(await prisma.submission.count()).toBe(0);
  });
  it("fails closed before activation and on stale heartbeat", async () => {
    const client = await player();
    expect((await post(client, payload())).status).toBe(503);
    await ready();
    await prisma.judgeControl.update({ where: { id: "local" }, data: { heartbeatAt: new Date(0) } });
    expect((await post(client, payload())).status).toBe(503);
    expect(await prisma.submission.count()).toBe(0);
  });
  it.each([{ language: "javascript" }, { duelId: "invented" }, { userId: "other" }, { code: "a".repeat(32769) }, { mode: "ranked" }])(
    "rejects invalid fields %#", async (extra) => {
      const client = await player();
      expect((await post(client, payload(extra))).status).toBe(422);
    });
  it("bounds bodies while streaming, independently of Content-Length", async () => {
    const client = await player();
    expect((await post(client, { code: "a".repeat(70000) })).status).toBe(413);
  });
  it("deduplicates concurrent retries and rejects changing payload under a key", async () => {
    const client = await player(); await ready();
    const body = payload();
    const responses = await Promise.all([post(client, body), post(client, body), post(client, body)]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 202]);
    const ids = await Promise.all(responses.map(async (r) => (await r.json()).id));
    expect(new Set(ids).size).toBe(1);
    expect(await prisma.submissionJob.count()).toBe(1);
    expect((await post(client, { ...body, code: "changed" })).status).toBe(409);
  });
  it("enforces private ownership with two independent sessions", async () => {
    const ada = await player(); const bob = new Client(); await bob.signUp("bob"); await ready();
    const { id } = await enqueue(ada);
    const response = await get(ada, id);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const text = await response.text();
    expect(text).not.toContain("code");
    expect(text).not.toContain("suite");
    expect((await get(bob, id)).status).toBe(404);
    expect((await get(ada, randomUUID())).status).toBe(404);
  });
  it("enforces outstanding quotas atomically", async () => {
    const client = await player(); await ready();
    const responses = await Promise.all(Array.from({ length: 6 }, () => post(client, payload())));
    expect(responses.filter((r) => r.status === 202)).toHaveLength(3);
    expect(responses.filter((r) => r.status === 429)).toHaveLength(3);
    expect(responses.find((r) => r.status === 429)?.headers.get("retry-after")).toBe("60");
  });
});
describe("durable queue", () => {
  it("commits a verdict and progress once despite concurrent finalizers", async () => {
    const client = await player(); await ready(); const { id } = await enqueue(client);
    const job = await claimJob("test-runtime", "test-policy"); expect(job?.submission.id).toBe(id);
    const results = await Promise.all([finalizeJob(id, job!.token, "accepted"), finalizeJob(id, job!.token, "accepted")]);
    expect(results.sort()).toEqual([false, true]);
    const progress = await prisma.userProblemProgress.findFirstOrThrow();
    expect(progress.attempts).toBe(1); expect(progress.bestSubmissionId).toBe(id);
    expect((await (await get(client, id)).json() as SubmissionDTO).verdict).toBe("accepted");
  });
  it("never counts Run or infrastructure failures", async () => {
    const client = await player(); await ready();
    const run = await enqueue(client, { mode: "run" });
    let job = await claimJob("test-runtime", "test-policy");
    await finalizeJob(run.id, job!.token, "accepted");
    expect(await prisma.userProblemProgress.count()).toBe(0);
    const submit = await enqueue(client);
    for (let i = 0; i < 3; i++) {
      job = await claimJob("test-runtime", "test-policy");
      expect(job).not.toBeNull();
      await finalizeJob(submit.id, job!.token, "internal_error");
      await prisma.submissionJob.update({ where: { submissionId: submit.id }, data: { availableAt: new Date(0) } });
    }
    expect(await prisma.userProblemProgress.count()).toBe(0);
    expect((await prisma.submission.findUniqueOrThrow({ where: { id: submit.id } })).verdict).toBe("internal_error");
  });
  it("fences expired leases and reclaims them without losing attempts", async () => {
    const client = await player(); await ready(); const { id } = await enqueue(client);
    const old = await claimJob("test-runtime", "test-policy");
    await prisma.submissionJob.update({ where: { submissionId: id }, data: { leaseUntil: new Date(0) } });
    expect(await renewLease(id, old!.token)).toBe(false);
    expect(await finalizeJob(id, old!.token, "accepted")).toBe(false);
    await recoverExpiredJobs();
    const current = await claimJob("test-runtime", "test-policy");
    expect(current!.token).not.toBe(old!.token);
    expect(await finalizeJob(id, old!.token, "accepted")).toBe(false);
    expect(await finalizeJob(id, current!.token, "wrong_answer")).toBe(true);
    expect((await prisma.userProblemProgress.findFirstOrThrow()).attempts).toBe(1);
  });
  it("allows at most one running job per account", async () => {
    const client = await player(); await ready(); await enqueue(client); await enqueue(client);
    const jobs = await Promise.all([claimJob("test-runtime", "test-policy"), claimJob("test-runtime", "test-policy")]);
    expect(jobs.filter(Boolean)).toHaveLength(1);
  });
  it("purges expired source and diagnostics", async () => {
    const client = await player(); await ready(); const { id } = await enqueue(client);
    const job = await claimJob("test-runtime", "test-policy");
    await finalizeJob(id, job!.token, "wrong_answer", [{ ordinal: 0, outcome: "wrong_answer", actual: "private", diagnostic: null, stdout: "private", stderr: null }]);
    await prisma.submissionSource.update({ where: { submissionId: id }, data: { expiresAt: new Date(0) } });
    const expiredView = await (await get(client, id)).json() as SubmissionDTO;
    expect(expiredView.samples[0]).toMatchObject({ actual: null, diagnostic: null, stdout: null, stderr: null });
    expect(await prisma.submissionSource.count()).toBe(1); // API expiry works before worker cleanup.
    await purgeExpiredSources();
    expect(await prisma.submissionSource.count()).toBe(0);
    const sample = await prisma.submissionSampleResult.findFirstOrThrow();
    expect(sample.actual).toBeNull(); expect(sample.stdout).toBeNull();
  });
  it("keeps suite versions immutable", async () => {
    const suite = await prisma.judgeSuite.findFirstOrThrow();
    await expect(prisma.judgeSuite.update({ where: { hash: suite.hash }, data: { payload: {} } })).rejects.toThrow();
  });
});




