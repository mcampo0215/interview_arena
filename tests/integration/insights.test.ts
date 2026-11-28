import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { getSkills } from "@/server/services/insights";
import { getHome } from "@/server/services/home";
import { getOperationalStatus } from "@/server/services/operations";
import { GET as skillsGet } from "@/app/api/v1/me/skills/route";
import { GET as homeGet } from "@/app/api/v1/home/route";
import { Client, resetUsers } from "../helpers/client";

let ada: Client, bob: Client, adaId: string, bobId: string;
beforeEach(async () => {
  await resetUsers();
  ada = new Client(); bob = new Client();
  await ada.signUp("ada"); await bob.signUp("bob");
  adaId = (await (await ada.getMe()).json()).id;
  bobId = (await (await bob.getMe()).json()).id;
});
// Explicit controlled verdict/clock fixtures exercise aggregation, not Python correctness.
async function fixture(userId: string, slug: string, verdict: string | null = "accepted", mode = "submit", status = "done", at = new Date()) {
  const problem = await prisma.problem.findUniqueOrThrow({ where: { slug } });
  return prisma.submission.create({ data: {
    id: randomUUID(), userId, problemId: problem.id, suiteHash: problem.suiteHash, mode,
    idempotencyKey: randomUUID(), requestHash: "controlled-insight-fixture", runtimeVersion: "fixture", policyVersion: "fixture",
    status, verdict, receivedAt: at, finishedAt: status === "done" ? at : null,
    source: { create: { code: "PRIVATE_SOURCE_SENTINEL", expiresAt: new Date(Date.now()+86400_000) } },
  } });
}

describe("private judged evidence", () => {
  it("requires a session, rejects identity/filter injection and revocation", async () => {
    expect((await skillsGet(new Request("http://localhost:3000/api/v1/me/skills"))).status).toBe(401);
    for (const query of ["userId=other","topic=Arrays","cursor=abc","userId=a&userId=b"]) {
      expect((await skillsGet(ada.request("/api/v1/me/skills?"+query))).status).toBe(422);
    }
    await ada.auth("/sign-out");
    expect((await skillsGet(ada.request("/api/v1/me/skills"))).status).toBe(401);
  });
  it("reports an honest empty history, nine catalog topics and deterministic unseen drills", async () => {
    const response = await skillsGet(ada.request("/api/v1/me/skills"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.has("x-request-id")).toBe(true);
    const data = await response.json();
    expect(data.totals).toEqual({ attempts: 0, accepted: 0, solvedProblems: 0, totalProblems: 18 });
    expect(data.topics).toHaveLength(9);
    expect(data.topics.every((t: { acceptanceRate: number | null }) => t.acceptanceRate === null)).toBe(true);
    expect(data.recent).toEqual([]);
    expect(data.recommendations).toHaveLength(3);
    expect(data.recommendations).toEqual((await getSkills(adaId)).recommendations);
  });
  it("reconciles final Submit counts and excludes Run, infrastructure, unfinished and other users", async () => {
    await fixture(adaId,"ticket-pair-budget","wrong_answer");
    await fixture(adaId,"ticket-pair-budget","compile_error");
    await fixture(adaId,"ticket-pair-budget");
    await fixture(adaId,"ticket-pair-budget");
    await fixture(adaId,"balance-point-index","time_limit");
    await fixture(adaId,"ticket-pair-budget","accepted","run");
    await fixture(adaId,"ticket-pair-budget","internal_error");
    await fixture(adaId,"ticket-pair-budget",null,"submit","running");
    await fixture(adaId,"ticket-pair-budget",null,"submit","queued");
    await fixture(bobId,"balance-point-index");
    const a = await getSkills(adaId), b = await getSkills(bobId);
    expect(a.totals).toEqual({ attempts: 5, accepted: 2, solvedProblems: 1, totalProblems: 18 });
    const hash = a.topics.find(t => t.topic === "Hash Maps")!;
    expect(hash).toMatchObject({ attempts: 4, accepted: 2, solvedProblems: 1, attemptedProblems: 1, acceptanceRate: 50 });
    expect(b.totals).toMatchObject({ attempts: 1, accepted: 1, solvedProblems: 1 });
    expect(a.recommendations[0].slug).toBe("balance-point-index");
    expect(a.recommendations.map(r => r.slug)).not.toContain("ticket-pair-budget");
    expect(a.recent).toHaveLength(5);
    const body = JSON.stringify(a);
    expect(body).not.toMatch(/PRIVATE_SOURCE_SENTINEL|suiteHash|runtimeVersion|sessionId|email|stdout|expected|diagnostic|timeMs/);
  });
  it("uses finished time for recency and a bounded deterministic recent-result order", async () => {
    const early = new Date("2026-01-01T12:00:00Z"), late = new Date("2026-01-02T12:00:00Z");
    await fixture(adaId,"ticket-pair-budget","wrong_answer","submit","done",early);
    const latest = await fixture(adaId,"ticket-pair-budget","accepted","submit","done",late);
    const result = await getSkills(adaId);
    expect(result.topics.find(t => t.topic === "Hash Maps")?.lastAttemptAt).toBe(late.toISOString());
    expect(result.recent[0].id).toBe(latest.id);
  });
  it("recommends review only after every active problem has an accepted Submit", async () => {
    const problems = await prisma.problem.findMany({ where: { isActive: true }, orderBy: { ordinal: "asc" } });
    for (const [i,p] of problems.entries()) await fixture(adaId,p.slug,"accepted","submit","done",new Date(Date.UTC(2026,0,i+1)));
    const result = await getSkills(adaId);
    expect(result.totals.solvedProblems).toBe(18);
    expect(result.recommendations).toHaveLength(3);
    expect(new Set(result.recommendations.map(r => r.topic)).size).toBe(3);
    expect(result.recommendations[0].slug).toBe(problems[0].slug);
    expect(result.recommendations.every(r => r.reason.startsWith("All catalog problems solved."))).toBe(true);
  });
  it("does not report retired catalog problems as current evidence", async () => {
    await fixture(adaId,"ticket-pair-budget");
    await prisma.problem.update({ where: { slug: "ticket-pair-budget" }, data: { isActive: false } });
    try {
      const result = await getSkills(adaId);
      expect(result.totals).toMatchObject({ attempts: 0, solvedProblems: 0, totalProblems: 17 });
      expect(result.recent).toEqual([]);
      expect(result.recommendations.map(r => r.slug)).not.toContain("ticket-pair-budget");
    } finally { await prisma.problem.update({ where: { slug: "ticket-pair-budget" }, data: { isActive: true } }); }
  });
  it("bounds concurrent refreshes per account and returns retry guidance", async () => {
    await prisma.duelLimit.create({ data: { userId: adaId, action: "insights", count: 58, windowAt: new Date() } });
    const responses = await Promise.all(Array.from({length:5}, () => skillsGet(ada.request("/api/v1/me/skills"))));
    expect(responses.filter(r => r.status === 200)).toHaveLength(2);
    expect(responses.filter(r => r.status === 429)).toHaveLength(3);
    expect(responses.find(r => r.status === 429)?.headers.get("retry-after")).toBe("60");
    expect((await skillsGet(bob.request("/api/v1/me/skills"))).status).toBe(200);
  });
});

describe("public home and private operations", () => {
  it("publishes only catalog and real public schedule, never private activity or entrants", async () => {
    await fixture(adaId,"ticket-pair-budget");
    const id = randomUUID();
    await prisma.tournament.create({ data: { id, name: "Public actual schedule", difficulty: "Easy", startsAt: new Date(Date.now()+600_000) } });
    try {
      const response = await homeGet(new Request("http://localhost:3000/api/v1/home"));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toContain("public, max-age=15");
      const data = await response.json();
      expect(data.problemCount).toBe(18); expect(data.topicCount).toBe(9);
      expect(data.tournaments.some((t: {id:string}) => t.id === id)).toBe(true);
      const text = JSON.stringify(data);
      expect(text).not.toMatch(/PRIVATE_SOURCE_SENTINEL|opponent|winnerId|userId|handle|rating|email|suiteHash|accepted|session|registered/);
      expect((await homeGet(ada.request("/api/v1/home?userId=other"))).status).toBe(422);
      expect((await getHome()).featured?.slug).toBe("ticket-pair-budget");
    } finally { await prisma.tournament.delete({where:{id}}); }
  });
  it("does not advertise stale registrations and bounds the published schedule", async () => {
    const ids = Array.from({length:7}, () => randomUUID());
    try {
      for (const [i,id] of ids.entries()) await prisma.tournament.create({ data: {id,name:"Schedule fixture",difficulty:"Easy",startsAt:new Date(Date.now()+(i?i*60_000:-60_000))} });
      const result = await getHome();
      expect(result.tournaments).toHaveLength(4);
      expect(result.tournaments.some(t => t.id === ids[0])).toBe(false);
    } finally { await prisma.tournament.deleteMany({where:{id:{in:ids}}}); }
  });
  it("reports local aggregate health and overdue retention without identities or diagnostics", async () => {
    const row = await fixture(adaId,"ticket-pair-budget",null,"submit","queued");
    await prisma.submissionSource.update({where:{submissionId:row.id},data:{expiresAt:new Date(0)}});
    await prisma.judgeControl.upsert({where:{id:"local"},create:{id:"local",enabled:true,runtimeVersion:"fixture",policyVersion:"fixture",heartbeatAt:new Date()},update:{enabled:true,heartbeatAt:new Date()}});
    await prisma.realtimeControl.upsert({where:{id:"local"},create:{id:"local",heartbeatAt:new Date()},update:{heartbeatAt:new Date()}});
    const result = await getOperationalStatus();
    expect(result.database).toBe("reachable");
    expect(result.judge.healthy).toBe(true); expect(result.realtime.healthy).toBe(true);
    expect(result.retention).toEqual({overdueSources:1,actionNeeded:true});
    expect(result.queue.queued).toBe(1);
    const text = JSON.stringify(result);
    expect(text).not.toContain(adaId); expect(text).not.toContain(row.id); expect(text).not.toMatch(/PRIVATE_SOURCE_SENTINEL|password|DATABASE_URL|suiteHash|runtimeVersion/);
    await prisma.judgeControl.update({where:{id:"local"},data:{heartbeatAt:new Date(0)}});
    expect((await getOperationalStatus()).judge.healthy).toBe(false);
  });
});
