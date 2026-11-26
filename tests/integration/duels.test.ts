import { beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { createRoom, joinRoom, getDuel, forfeitDuel, heartbeatRealtime, setPresence } from "@/server/services/duels";
import { createSubmission } from "@/server/services/submissions";
import { POST as roomsPost } from "@/app/api/v1/duels/rooms/route";
import { GET as duelGet } from "@/app/api/v1/duels/[id]/route";
import { Client, ORIGIN, resetUsers } from "../helpers/client";
// Database verdict/time fixtures below test duel transactions. Actual Python/browser proof is separate.
let ada: Client, bob: Client, a: string, b: string;
async function control() {
  const [row] = await prisma.$queryRaw<{ at: Date }[]>`SELECT clock_timestamp() AS at`;
  await prisma.realtimeControl.upsert({ where: { id: "local" }, create: { id: "local", heartbeatAt: row.at }, update: { heartbeatAt: row.at } });
  const values = { enabled: true, runtimeVersion: "test-runtime", policyVersion: "test-policy", heartbeatAt: row.at };
  await prisma.judgeControl.upsert({ where: { id: "local" }, create: { id: "local", ...values }, update: values });
}
async function room() {
  const { id } = await createRoom(a, { difficulty: "Easy", idempotencyKey: randomUUID() });
  return { id, code: (await getDuel(a, id)).inviteCode! };
}
async function match() {
  const result = await room();
  await joinRoom(b, result.code);
  await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '1 second', "deadlineAt"=clock_timestamp()+interval '9 minutes' WHERE id=${result.id}`;
  return { ...result, slug: (await getDuel(a, result.id)).problem!.slug };
}
async function submit(userId: string, id: string, slug: string, mode: "run" | "submit" = "submit") {
  return createSubmission(userId, { slug, duelId: id, mode, language: "python", code: "# controlled verdict fixture", idempotencyKey: randomUUID() });
}
async function verdict(id: string, value: string) {
  await prisma.submission.update({ where: { id }, data: { status: "done", verdict: value, finishedAt: new Date() } });
}
beforeEach(async () => {
  await resetUsers(); await control();
  ada = new Client(); bob = new Client();
  expect((await ada.signUp("ada")).status).toBe(200);
  expect((await bob.signUp("bob")).status).toBe(200);
  a = (await prisma.user.findUniqueOrThrow({ where: { handle: "ada" } })).id;
  b = (await prisma.user.findUniqueOrThrow({ where: { handle: "bob" } })).id;
});
describe("private room authority and privacy", () => {
  it("requires session, same origin, strict fields and membership", async () => {
    const post = (client: Client, extra = {}, origin = ORIGIN) => roomsPost(client.request("/api/v1/duels/rooms", { method: "POST",
      headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ difficulty: "Easy", idempotencyKey: randomUUID(), ...extra }) }));
    expect((await post(new Client())).status).toBe(401);
    expect((await post(ada, {}, "https://evil.test")).status).toBe(403);
    expect((await post(ada, { winnerId: a })).status).toBe(422);
    const { id } = await room();
    expect((await duelGet(bob.request("/api/v1/duels/" + id), { params: Promise.resolve({ id }) })).status).toBe(404);
    await expect(forfeitDuel(b, id)).rejects.toMatchObject({ status: 404 });
  });
  it("hides the assigned problem until start and discloses only public player fields", async () => {
    const { id, code } = await room();
    expect(code).toMatch(/^[a-f0-9]{32}$/);
    expect((await getDuel(a, id)).problem).toBeNull();
    await joinRoom(b, code);
    const one = await getDuel(a, id), two = await getDuel(b, id);
    expect(one.problem).toBeNull(); expect(two.problem).toBeNull();
    expect(one.startsAt).toBe(two.startsAt); expect(one.deadlineAt).toBe(two.deadlineAt);
    expect(two.inviteCode).toBeNull();
    expect(JSON.stringify(two)).not.toMatch(/email|suiteHash|runtimeVersion|password|source|expected.*hidden/);
    await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${id}`;
    expect((await getDuel(a, id)).problem).toEqual((await getDuel(b, id)).problem);
  });
  it("deduplicates concurrent creates, rejects changed keys and prevents multiple open seats", async () => {
    const body = { difficulty: "Easy" as const, idempotencyKey: randomUUID() };
    const results = await Promise.all([createRoom(a, body), createRoom(a, body)]);
    expect(results[0].id).toBe(results[1].id);
    expect(await prisma.duel.count()).toBe(1);
    await expect(createRoom(a, { ...body, difficulty: "Hard" })).rejects.toMatchObject({ status: 409 });
    await expect(createRoom(a, { ...body, idempotencyKey: randomUUID() })).rejects.toMatchObject({ status: 409 });
  });
  it("rejects self joins and atomically admits only one of two guests", async () => {
    const { id, code } = await room();
    await expect(joinRoom(a, code)).rejects.toMatchObject({ status: 409 });
    const carol = new Client(); await carol.signUp("carol");
    const c = (await prisma.user.findUniqueOrThrow({ where: { handle: "carol" } })).id;
    const results = await Promise.allSettled([joinRoom(b, code), joinRoom(c, code)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.duelParticipant.count({ where: { duelId: id } })).toBe(2);
    const guest = (await prisma.duelParticipant.findFirstOrThrow({ where: { duelId: id, seat: 1 } })).userId;
    expect((await joinRoom(guest, code)).id).toBe(id);
  });
  it("expires invites, releases seats, and persists failed-guess limits", async () => {
    const { id, code } = await room();
    await prisma.duel.update({ where: { id }, data: { expiresAt: new Date(0) } });
    await expect(joinRoom(b, code)).rejects.toMatchObject({ status: 404 });
    expect((await getDuel(a, id)).reason).toBe("invite_expired");
    expect(await prisma.activeDuelSeat.count()).toBe(0);
    for (let i = 0; i < 19; i++) await expect(joinRoom(b, "0".repeat(32))).rejects.toMatchObject({ status: 404 });
    await expect(joinRoom(b, "0".repeat(32))).rejects.toMatchObject({ status: 429 });
  });
  it("fails closed when realtime or judge is unavailable", async () => {
    await prisma.realtimeControl.deleteMany();
    await expect(room()).rejects.toMatchObject({ status: 503 });
    await control(); await prisma.judgeControl.update({ where: { id: "local" }, data: { enabled: false } });
    await expect(room()).rejects.toMatchObject({ status: 503 });
    expect(await prisma.duel.count()).toBe(0);
  });
});
describe("receipt order, timeouts and exactly-once outcomes", () => {
  it("rejects early, unrelated, outsider and late code", async () => {
    const { id, code } = await room(); await joinRoom(b, code);
    const row = await prisma.duel.findUniqueOrThrow({ where: { id } });
    const slug = (row.publicProblem as { slug: string }).slug;
    await expect(submit(a, id, slug)).rejects.toMatchObject({ status: 409 });
    await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${id}`;
    await expect(submit(a, id, "not-assigned")).rejects.toMatchObject({ status: 409 });
    const c = new Client(); await c.signUp("carol");
    const outsider = (await prisma.user.findUniqueOrThrow({ where: { handle: "carol" } })).id;
    await expect(submit(outsider, id, slug)).rejects.toMatchObject({ status: 404 });
    await prisma.$executeRaw`UPDATE duel SET "deadlineAt"=clock_timestamp()-interval '1 millisecond' WHERE id=${id}`;
    await expect(submit(a, id, slug)).rejects.toMatchObject({ status: 409 });
    expect(await prisma.submission.count()).toBe(0);
  });
  it("waits for earlier pending code even when the later submission judges accepted first", async () => {
    const { id, slug } = await match();
    const first = await submit(a, id, slug), second = await submit(b, id, slug);
    await prisma.$executeRaw`UPDATE submission SET "receivedAt"=clock_timestamp()-interval '100 milliseconds' WHERE id=${first.id}`;
    await verdict(second.id, "accepted");
    expect((await getDuel(b, id)).state).toBe("active");
    await verdict(first.id, "accepted");
    const snapshots = await Promise.all([getDuel(a, id), getDuel(b, id)]);
    expect(snapshots.every((s) => s.winnerId === a && s.state === "completed")).toBe(true);
    expect(await prisma.duelEvent.count({ where: { duelId: id, kind: "match_ended" } })).toBe(1);
    expect(await prisma.activeDuelSeat.count()).toBe(0);
    expect((await prisma.profile.findMany()).every((p) => p.rating === 1200)).toBe(true);
  });
  it("draws exact recorded-time ties across players", async () => {
    const { id, slug } = await match();
    const one = await submit(a, id, slug), two = await submit(b, id, slug);
    const receipt = (await prisma.submission.findUniqueOrThrow({ where: { id: one.id } })).receivedAt;
    await prisma.submission.update({ where: { id: two.id }, data: { receivedAt: receipt } });
    await verdict(one.id, "accepted"); await verdict(two.id, "accepted");
    const result = await getDuel(a, id);
    expect(result.reason).toBe("simultaneous_acceptance"); expect(result.winnerId).toBeNull();
  });
  it("does not end on a wrong answer or an accepted Run", async () => {
    const { id, slug } = await match();
    const wrong = await submit(a, id, slug), run = await submit(b, id, slug, "run");
    await verdict(wrong.id, "wrong_answer"); await verdict(run.id, "accepted");
    expect((await getDuel(a, id)).state).toBe("active");
    const next = await submit(a, id, slug); await verdict(next.id, "accepted");
    expect((await getDuel(b, id)).winnerId).toBe(a);
  });
  it("waits past deadline for on-time finals and then honours their receipt", async () => {
    const { id, slug } = await match(); const pending = await submit(a, id, slug);
    await prisma.$executeRaw`UPDATE duel SET "deadlineAt"=clock_timestamp()-interval '1 millisecond' WHERE id=${id}`;
    expect((await getDuel(a, id)).state).toBe("judging_pending");
    await verdict(pending.id, "accepted");
    expect((await getDuel(b, id)).winnerId).toBe(a);
  });
  it("draws without an accepted final; infrastructure failure never becomes a player's loss", async () => {
    const { id, slug } = await match(); const failed = await submit(a, id, slug);
    await verdict(failed.id, "internal_error");
    expect((await getDuel(a, id)).reason).toBe("judge_unavailable");
    expect((await getDuel(a, id)).winnerId).toBeNull();
    const other = await match();
    await prisma.$executeRaw`UPDATE duel SET "deadlineAt"=clock_timestamp()-interval '1 millisecond' WHERE id=${other.id}`;
    expect((await getDuel(a, other.id)).reason).toBe("timeout_draw");
  });
  it("voids unresolved jobs after the bounded five-minute grace", async () => {
    const { id, slug } = await match(); const pending = await submit(a, id, slug);
    await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '10 minutes', "deadlineAt"=clock_timestamp()-interval '301 seconds' WHERE id=${id}`;
    await prisma.$executeRaw`UPDATE submission SET "receivedAt"=clock_timestamp()-interval '302 seconds' WHERE id=${pending.id}`;
    expect((await getDuel(a, id)).reason).toBe("judge_grace_expired");
  });
  it("uses a 60-second reconnect grace and never pauses the stored deadline", async () => {
    const { id } = await match();
    await setPresence(a, id, true); await setPresence(b, id, true);
    const before = await getDuel(a, id);
    await setPresence(b, id, false);
    expect((await getDuel(a, id)).state).toBe("active");
    await setPresence(b, id, true);
    expect((await getDuel(a, id)).deadlineAt).toBe(before.deadlineAt);
    await setPresence(b, id, false);
    await prisma.duelParticipant.update({ where: { duelId_userId: { duelId: id, userId: b } }, data: { lastSeenAt: new Date(0) } });
    expect((await getDuel(a, id)).winnerId).toBe(a);
  });
  it("voids service outages before refreshing health and forfeit is idempotent", async () => {
    const { id } = await match();
    await prisma.realtimeControl.update({ where: { id: "local" }, data: { heartbeatAt: new Date(0) } });
    await heartbeatRealtime();
    expect((await getDuel(a, id)).reason).toBe("realtime_unavailable");
    const another = await match();
    await Promise.all([forfeitDuel(a, another.id), forfeitDuel(a, another.id)]);
    expect((await getDuel(a, another.id)).winnerId).toBe(b);
    expect(await prisma.duelEvent.count({ where: { duelId: another.id, kind: "match_ended" } })).toBe(1);
  });
});
