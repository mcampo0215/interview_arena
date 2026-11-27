import "server-only";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import type { Prisma, Duel } from "@/generated/prisma/client";
import { ApiError } from "@/server/api/errors";
import type { DuelDTO, RoomInput } from "@/lib/validation/duel";
import { recordRankedResult } from "./ratings";
import type { Problem, Topic } from "@/types";
type Tx = Prisma.TransactionClient;
export const OPEN_STATES = ["waiting", "countdown", "active", "judging_pending"];
const terminal = (d: Duel) => !OPEN_STATES.includes(d.state);
const conflict = (message: string) => new ApiError(409, "conflict", message);
const unavailable = () => new ApiError(503, "service_unavailable", "The private-duel service or judge is unavailable. Try again shortly.");
export async function dbNow(tx: Tx): Promise<Date> {
  const [row] = await tx.$queryRaw<{ at: Date }[]>`SELECT clock_timestamp()::timestamptz(3) AS at`;
  return row.at;
}
export async function lockDuel(tx: Tx, id: string): Promise<Duel> {
  const rows = await tx.$queryRaw<Duel[]>`SELECT * FROM "duel" WHERE "id" = ${id} FOR UPDATE`;
  if (!rows[0]) throw new ApiError(404, "not_found", "Duel not found.");
  return rows[0];
}
export async function duelEvent(tx: Tx, id: string, kind: string, actorId: string | null = null) {
  const row = await tx.duel.update({ where: { id }, data: { sequence: { increment: 1 } }, select: { sequence: true } });
  await tx.duelEvent.create({ data: { duelId: id, sequence: row.sequence, kind, actorId, at: await dbNow(tx) } });
}
async function finish(tx: Tx, duel: Duel, now: Date, reason: string, winnerId: string | null, cancelled = false) {
  if (terminal(duel)) return duel;
  const result = await tx.duel.update({ where: { id: duel.id }, data: {
    state: cancelled ? "cancelled" : "completed", winnerId, reason, finishedAt: now,
  } });
  await recordRankedResult(tx, result, now);
  await tx.activeDuelSeat.deleteMany({ where: { duelId: duel.id } });
  await duelEvent(tx, duel.id, "match_ended");
  return tx.duel.findUniqueOrThrow({ where: { id: duel.id } });
}
async function realtimeHealthy(tx: Tx, now: Date) {
  const control = await tx.realtimeControl.findUnique({ where: { id: "local" } });
  return !!control && now.getTime() - control.heartbeatAt.getTime() <= 15_000;
}
export async function requireServices(tx: Tx, now: Date) {
  const gate = await tx.judgeControl.findUnique({ where: { id: "local" } });
  if (!await realtimeHealthy(tx, now) || !gate?.enabled || !gate.heartbeatAt || now.getTime() - gate.heartbeatAt.getTime() > 20_000) throw unavailable();
  return gate;
}
/** Caller holds the duel row lock. Reads of submissions are MVCC reads: never lock jobs in reverse order. */
export async function advanceDuel(tx: Tx, duel: Duel, now: Date): Promise<Duel> {
  if (terminal(duel)) return duel;
  if (duel.state === "waiting") {
    return now >= duel.expiresAt ? finish(tx, duel, now, "invite_expired", null, true) : duel;
  }
  if (!await realtimeHealthy(tx, now)) return finish(tx, duel, now, "realtime_unavailable", null, true);
  if (!duel.startsAt || !duel.deadlineAt) return finish(tx, duel, now, "invalid_match", null, true);
  const startsAt = duel.startsAt;
  const deadlineAt = duel.deadlineAt;
  const players = await tx.duelParticipant.findMany({ where: { duelId: duel.id } });
  if (players.length !== 2) return finish(tx, duel, now, "participant_unavailable", null, true);
  if (duel.state === "countdown" && now >= startsAt) {
    duel = await tx.duel.update({ where: { id: duel.id }, data: { state: "active" } });
    await duelEvent(tx, duel.id, "match_started");
  }
  if (now < startsAt) return duel;
  const finals = await tx.submission.findMany({
    where: { duelId: duel.id, mode: "submit", receivedAt: { gte: startsAt, lt: deadlineAt } },
    orderBy: [{ receivedAt: "asc" }, { id: "asc" }],
    select: { userId: true, receivedAt: true, status: true, verdict: true },
  });
  const accepted = finals.find((s) => s.status === "done" && s.verdict === "accepted");
  const relevant = finals.filter((s) => !accepted || s.receivedAt <= accepted.receivedAt);
  if (relevant.some((s) => s.status === "done" && s.verdict === "internal_error")) {
    return finish(tx, duel, now, "judge_unavailable", null, true);
  }
  const pending = relevant.some((s) => s.status !== "done");
  if (accepted && !pending) {
    const tied = finals.some((s) => s.userId !== accepted.userId && s.verdict === "accepted" && s.receivedAt.getTime() === accepted.receivedAt.getTime());
    return finish(tx, duel, now, tied ? "simultaneous_acceptance" : "accepted", tied ? null : accepted.userId);
  }
  if (now >= deadlineAt) {
    if (!pending) return finish(tx, duel, now, "timeout_draw", null);
    if (now.getTime() >= deadlineAt.getTime() + 300_000) return finish(tx, duel, now, "judge_grace_expired", null, true);
    if (duel.state !== "judging_pending") {
      duel = await tx.duel.update({ where: { id: duel.id }, data: { state: "judging_pending" } });
      await duelEvent(tx, duel.id, "judging_pending");
    }
    return duel;
  }
  // A missing client gets 60 seconds. Pending final verdicts are resolved before a disconnect loss.
  if (!finals.some((s) => s.status !== "done")) {
    const absent = players.filter((p) => !p.connected && now.getTime() - p.lastSeenAt.getTime() >= 60_000);
    if (absent.length === 2) return finish(tx, duel, now, "both_disconnected", null, true);
    if (absent.length === 1) return finish(tx, duel, now, "disconnect_forfeit", players.find((p) => p.userId !== absent[0].userId)!.userId);
  }
  return duel;
}
/** Separate committed counter so failed invite guesses consume the quota too. */
async function limit(userId: string, action: "create" | "join") {
  const windowMs = action === "create" ? 3600_000 : 60_000;
  const max = action === "create" ? 10 : 20;
  const allowed = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 6)`;
    const now = await dbNow(tx);
    const old = await tx.duelLimit.findUnique({ where: { userId_action: { userId, action } } });
    const fresh = !old || now.getTime() - old.windowAt.getTime() >= windowMs;
    const count = fresh ? 1 : old.count + 1;
    await tx.duelLimit.upsert({ where: { userId_action: { userId, action } },
      create: { userId, action, windowAt: now, count }, update: { count, ...(fresh ? { windowAt: now } : {}) } });
    return count <= max;
  });
  if (!allowed) throw new ApiError(429, "rate_limited", "Room limit reached. Try again later.");
}
async function assertNotQueued(tx: Tx, userId: string, now: Date) {
  if(await tx.tournamentSeat.findUnique({where:{userId}})) throw conflict("Leave your tournament check-in before creating or joining another duel.");
  const queued = await tx.rankedQueue.findFirst({ where: { userId, state: "waiting", heartbeatAt: { gt: new Date(now.getTime() - 20_000) } } });
  if (queued) throw conflict("Leave the ranked queue before creating or joining a friend room.");
}
async function freeSeat(tx: Tx, userId: string, now: Date) {
  const seat = await tx.activeDuelSeat.findUnique({ where: { userId } });
  if (seat) {
    const duel = await advanceDuel(tx, await lockDuel(tx, seat.duelId), now);
    if (!terminal(duel)) throw conflict("You already have an open private duel. Return to it first.");
  }
}
export async function createRoom(userId: string, input: RoomInput) {
  await limit(userId, "create");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const previous = await tx.duel.findUnique({ where: { creatorId_idempotencyKey: { creatorId: userId, idempotencyKey: input.idempotencyKey } } });
    if (previous) {
      if (previous.kind !== "private" || previous.difficulty !== input.difficulty) throw conflict("This request key was already used with another difficulty.");
      return { id: previous.id };
    }
    const now = await dbNow(tx);
    const gate = await requireServices(tx, now);
    await assertNotQueued(tx, userId, now);
    await freeSeat(tx, userId, now);
    if (await tx.duel.count({ where: { state: { in: OPEN_STATES } } }) >= 100) throw unavailable();
    return createPinnedDuel(tx, userId, input, now, gate);
  });
}
export async function createPinnedDuel(tx: Tx, userId: string, input: RoomInput, now: Date,
  gate: { runtimeVersion: string; policyVersion: string }, guestId?: string, kind: "ranked" | "tournament" = "ranked") {
    const choices = await tx.problem.findMany({ where: { isActive: true, difficulty: input.difficulty }, orderBy: { ordinal: "asc" },
    select: { id: true, slug: true, title: true, topic: true, difficulty: true, estimatedMinutes: true, summary: true,
      statement: true, constraints: true, hints: true, starterCode: true, suiteHash: true,
      testCases: { where: { isSample: true }, orderBy: { ordinal: "asc" }, select: { displayInput: true, displayExpected: true, explanation: true } },
      _count: { select: { testCases: { where: { isSample: false } } } } } });
  if (!choices.length) throw unavailable();
  const { id: problemId, suiteHash, testCases, _count, ...content } = choices[randomInt(choices.length)];
  const publicProblem: Problem = { ...content, topic: content.topic as Topic, hiddenTestCount: _count.testCases,
    sampleTests: testCases.map((s) => ({ input: s.displayInput ?? "", expected: s.displayExpected ?? "", ...(s.explanation ? { explanation: s.explanation } : {}) })) };
  const id = randomUUID();
  await tx.duel.create({ data: { id, creatorId: userId, idempotencyKey: input.idempotencyKey,
    inviteCode: randomBytes(16).toString("hex"), difficulty: input.difficulty, problemId, suiteHash,
    runtimeVersion: gate.runtimeVersion, policyVersion: gate.policyVersion, publicProblem: publicProblem as unknown as Prisma.InputJsonValue,
    createdAt: now, expiresAt: new Date(now.getTime() + 600_000),
    participants: { create: { userId, seat: 0, lastSeenAt: now } },
    seats: { create: { userId } }, events: { create: { sequence: 1, kind: "room_created", actorId: userId, at: now } } } });

  if (guestId) {
    await tx.duel.update({ where: { id }, data: { kind, state: "countdown", startsAt: new Date(now.getTime() + 4000),
      deadlineAt: new Date(now.getTime() + 4000 + { Easy: 600, Medium: 900, Hard: 1200 }[input.difficulty] * 1000) } });
    await tx.duelParticipant.create({ data: { duelId: id, userId: guestId, seat: 1, lastSeenAt: now } });
    await tx.activeDuelSeat.create({ data: { userId: guestId, duelId: id } });
    await duelEvent(tx, id, "match_found");
  }
  return { id };
}

export async function joinRoom(userId: string, code: string) {
  await limit(userId, "join");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const found = await tx.duel.findUnique({ where: { inviteCode: code }, select: { id: true } });
    if (!found) throw new ApiError(404, "not_found", "Invite unavailable or expired.");
    let duel = await lockDuel(tx, found.id);
    const now = await dbNow(tx);
    if (await tx.duelParticipant.findUnique({ where: { duelId_userId: { duelId: duel.id, userId } } })) {
      if (duel.creatorId === userId) throw conflict("A second account must join your invite.");
      return { id: duel.id };
    }
    if (duel.state !== "waiting" || now >= duel.expiresAt) throw new ApiError(404, "not_found", "Invite unavailable or expired.");
    const gate = await requireServices(tx, now);
    if (duel.runtimeVersion !== gate.runtimeVersion || duel.policyVersion !== gate.policyVersion) throw unavailable();
    await assertNotQueued(tx, userId, now);
    await freeSeat(tx, userId, now);
    // freeSeat may advance another room only; this waiting row remains exclusively locked.
    const startsAt = new Date(now.getTime() + 4000);
    const duration = { Easy: 600, Medium: 900, Hard: 1200 }[duel.difficulty];
    await tx.duelParticipant.create({ data: { duelId: duel.id, userId, seat: 1, lastSeenAt: now } });
    await tx.activeDuelSeat.create({ data: { userId, duelId: duel.id } });
    duel = await tx.duel.update({ where: { id: duel.id }, data: { state: "countdown", startsAt, deadlineAt: new Date(startsAt.getTime() + duration * 1000) } });
    await duelEvent(tx, duel.id, "match_found", userId);
    return { id: duel.id };
  });
}
export async function getDuel(userId: string, id: string): Promise<DuelDTO> {
  return prisma.$transaction(async (tx) => {
    let duel = await lockDuel(tx, id);
    if (!await tx.duelParticipant.findUnique({ where: { duelId_userId: { duelId: id, userId } } })) throw new ApiError(404, "not_found", "Duel not found.");
    const now = await dbNow(tx);
    duel = await advanceDuel(tx, duel, now);
    const players = await tx.duelParticipant.findMany({ where: { duelId: id }, orderBy: { seat: "asc" },
      select: { userId: true, connected: true, user: { select: { handle: true, name: true, profile: { select: { avatarColor: true } } } } } });
    const events = await tx.duelEvent.findMany({ where: { duelId: id }, orderBy: { sequence: "desc" }, take: 50,
      select: { sequence: true, kind: true, actorId: true, at: true } });
    const latest = await tx.duel.findUniqueOrThrow({ where: { id } });
    const rating = await tx.ratingEvent.findUnique({ where: { duelId_userId: { duelId: id, userId } }, select: { delta: true, after: true } });
    const tournamentAttempt=await tx.tournamentAttempt.findUnique({where:{duelId:id},select:{match:{select:{tournamentId:true}}}});
    return { version: 1, tournamentId:tournamentAttempt?.match.tournamentId??null, id, kind: duel.kind as DuelDTO["kind"], ratingDelta: rating?.delta ?? 0, ratingAfter: rating?.after ?? null, sequence: latest.sequence, serverTime: now.toISOString(), state: duel.state as DuelDTO["state"],
      difficulty: duel.difficulty, inviteCode: duel.kind === "private" && duel.creatorId === userId && duel.state === "waiting" ? duel.inviteCode : null,
      expiresAt: duel.expiresAt.toISOString(), startsAt: duel.startsAt?.toISOString() ?? null, deadlineAt: duel.deadlineAt?.toISOString() ?? null,
      winnerId: duel.winnerId, reason: duel.reason,
      problem: duel.startsAt && now >= duel.startsAt ? duel.publicProblem as unknown as Problem : null,
      participants: players.map((p) => ({ userId: p.userId, handle: p.user.handle, displayName: p.user.name, avatarColor: p.user.profile?.avatarColor ?? "lime", connected: p.connected, isYou: p.userId === userId })),
      events: events.reverse().map((e) => ({ ...e, at: e.at.toISOString() })) };
  });
}
export async function currentDuel(userId: string) {
  const seat = await prisma.activeDuelSeat.findUnique({ where: { userId } });
  return seat ? getDuel(userId, seat.duelId) : null;
}
export async function forfeitDuel(userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    let duel = await lockDuel(tx, id);
    const players = await tx.duelParticipant.findMany({ where: { duelId: id }, select: { userId: true } });
    if (!players.some((p) => p.userId === userId)) throw new ApiError(404, "not_found", "Duel not found.");
    const now = await dbNow(tx);
    duel = await advanceDuel(tx, duel, now);
    if (terminal(duel)) return;
    const beforeStart = duel.kind === "private" && (!duel.startsAt || now < duel.startsAt);
    await finish(tx, duel, now, beforeStart ? "room_cancelled" : "forfeit",
      beforeStart ? null : players.find((p) => p.userId !== userId)!.userId, beforeStart);
  });
}
export async function setPresence(userId: string, id: string, connected: boolean) {
  await prisma.$transaction(async (tx) => {
    const duel = await lockDuel(tx, id);
    if (terminal(duel)) return;
    const member = await tx.duelParticipant.findUnique({ where: { duelId_userId: { duelId: id, userId } } });
    if (!member) throw new ApiError(404, "not_found", "Duel not found.");
    await tx.duelParticipant.update({ where: { duelId_userId: { duelId: id, userId } }, data: { connected, lastSeenAt: await dbNow(tx) } });
    if (member.connected !== connected) await duelEvent(tx, id, connected ? "reconnected" : "disconnected", userId);
  });
}
export async function heartbeatRealtime() {
  await prisma.$transaction(async (tx) => {
    // Same lock order as create/join: admission first, then room rows.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const now = await dbNow(tx);
    const previous = await tx.realtimeControl.findUnique({ where: { id: "local" } });
    // A service outage voids live matches before publishing a fresh healthy heartbeat.
    if (!previous || now.getTime() - previous.heartbeatAt.getTime() > 15_000) {
      const open = await tx.duel.findMany({ where: { state: { in: ["countdown", "active", "judging_pending"] } }, select: { id: true } });
      for (const { id } of open) {
        const duel = await lockDuel(tx, id);
        if (!terminal(duel)) await finish(tx, duel, now, "realtime_unavailable", null, true);
      }
    }
    await tx.realtimeControl.upsert({ where: { id: "local" }, create: { id: "local", heartbeatAt: now }, update: { heartbeatAt: now } });
  });
}
export async function sweepDuels() {
  const rows = await prisma.duel.findMany({ where: { state: { in: OPEN_STATES } }, take: 100, orderBy: { createdAt: "asc" }, select: { id: true } });
  for (const { id } of rows) await prisma.$transaction(async (tx) => advanceDuel(tx, await lockDuel(tx, id), await dbNow(tx)));
}
/** Admission shares the row lock with deadline/result transitions. No client clock is used. */
export async function authorizeDuelSubmission(tx: Tx, userId: string, id: string, slug: string) {
  let duel = await lockDuel(tx, id);
  if (!await tx.duelParticipant.findUnique({ where: { duelId_userId: { duelId: id, userId } } })) throw new ApiError(404, "not_found", "Duel not found.");
  const now = await dbNow(tx);
  duel = await advanceDuel(tx, duel, now);
  if (duel.state !== "active" || !duel.startsAt || !duel.deadlineAt || now < duel.startsAt || now >= duel.deadlineAt) throw conflict("This duel is not accepting submissions.");
  const problem = duel.publicProblem as unknown as Problem;
  if (slug !== problem.slug) throw conflict("Submit the assigned duel problem.");
  return { duel, receivedAt: now };
}

export async function voidTournamentDuel(tx: Tx,duel: Duel,now: Date){
 if(duel.kind!=="tournament")throw new Error("Not a tournament duel");
 return finish(tx,duel,now,"tournament_cancelled",null,true);
}
