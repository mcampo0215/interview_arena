import "server-only";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { createPinnedDuel, dbNow, requireServices } from "./duels";
import type { QueueDTO } from "@/lib/validation/competition";
import type { Difficulty } from "@/types";
import type { Prisma } from "@/generated/prisma/client";
async function expire(tx: Prisma.TransactionClient, now: Date) {
  await tx.rankedQueue.updateMany({ where: { state: "waiting", OR: [
    { heartbeatAt: { lte: new Date(now.getTime() - 20_000) } }, { createdAt: { lte: new Date(now.getTime() - 600_000) } },
    { session: { expiresAt: { lte: now } } },
  ] }, data: { state: "expired" } });
}
async function quota(userId: string, action = "queue") {
  const ok = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 6)`;
    const now = await dbNow(tx);
    const old = await tx.duelLimit.findUnique({ where: { userId_action: { userId, action } } });
    const fresh = !old || now.getTime() - old.windowAt.getTime() >= 60_000;
    const count = fresh ? 1 : old.count + 1;
    await tx.duelLimit.upsert({ where: { userId_action: { userId, action } }, create: { userId, action, count, windowAt: now },
      update: { count, ...(fresh ? { windowAt: now } : {}) } });
    return count <= (action === "queue" ? 10 : 30);
  });
  if (!ok) throw new ApiError(429,"rate_limited","Ranked queue limit reached. Try again shortly.");
}
export async function enqueueRanked(userId: string, sessionId: string, difficulty: Difficulty, id: string): Promise<QueueDTO> {
  await quota(userId);
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const now = await dbNow(tx); await requireServices(tx, now); await expire(tx, now);
    if (!await tx.session.findFirst({ where: { id: sessionId, userId, expiresAt: { gt: now } }, select: { id: true } })) throw new ApiError(401,"unauthenticated","Sign in again.");
    const existing = await tx.rankedQueue.findUnique({ where: { id } });
    if (existing) {
      if (existing.userId !== userId || existing.difficulty !== difficulty) throw new ApiError(409,"conflict","This queue key was already used.");
      return;
    }
    if (await tx.tournamentSeat.findUnique({where:{userId}})) throw new ApiError(409,"conflict","Leave your tournament check-in before joining a ranked queue.");
    if (await tx.activeDuelSeat.findUnique({ where: { userId } })) throw new ApiError(409,"conflict","Finish or leave your current duel first.");
    if (await tx.rankedQueue.findFirst({ where: { userId, state: "waiting" } })) throw new ApiError(409,"conflict","You already have a ranked queue entry.");
    if (await tx.rankedQueue.count({ where: { state: "waiting" } }) >= 100) throw new ApiError(503,"service_unavailable","The ranked queue is full.");
    await tx.rankedQueue.create({ data: { id, userId, sessionId, difficulty, createdAt: now, heartbeatAt: now } });
  });
  return getQueue(userId, id);
}
export async function getQueue(userId: string, id?: string): Promise<QueueDTO | never> {
  const row = id ? await prisma.rankedQueue.findFirst({ where: { id, userId } })
    : await prisma.rankedQueue.findFirst({ where: { userId, state: "waiting" }, orderBy: { createdAt: "desc" } });
  if (!row) throw new ApiError(404,"not_found","Ranked queue entry not found.");
  const now = await dbNow(prisma);
  return { id: row.id, state: row.state, difficulty: row.difficulty, duelId: row.duelId, serverTime: now.toISOString() };
}
export async function heartbeatQueue(userId: string, sessionId: string, id: string): Promise<QueueDTO> {
  await quota(userId,"queue-heartbeat");
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const now = await dbNow(tx); await expire(tx, now);
    const entry = await tx.rankedQueue.findFirst({ where: { id, userId } });
    if (!entry) throw new ApiError(404,"not_found","Ranked queue entry not found.");
    if (entry.state !== "waiting") return;
    await requireServices(tx, now);
    if (!await tx.session.findFirst({ where: { id: sessionId, userId, expiresAt: { gt: now } } })) throw new ApiError(401,"unauthenticated","Sign in again.");
    await tx.rankedQueue.update({ where: { id }, data: { sessionId, heartbeatAt: now } });
  });
  return getQueue(userId,id);
}
export async function cancelQueue(userId: string, id: string) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const row = await tx.rankedQueue.findFirst({ where: { id, userId } });
    if (!row) throw new ApiError(404,"not_found","Ranked queue entry not found.");
    if (row.state === "waiting") await tx.rankedQueue.update({ where: { id }, data: { state: "cancelled" } });
  });
  return getQueue(userId,id);
}
/** One database admission lock covers matching, cancellation, and private-room admission. */
export async function matchRankedQueue() {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 5)`;
    const now = await dbNow(tx); await expire(tx,now);
    const entries = await tx.rankedQueue.findMany({ where: { state: "waiting" }, take: 100, orderBy: [{ createdAt: "asc" },{ id: "asc" }],
      select: { id: true, userId: true, difficulty: true, createdAt: true, user: { select: { profile: { select: { rating: true } } } } } });
    if (entries.length < 2) return;
    const gate = await requireServices(tx,now);
    const used = new Set<string>();
    for (const first of entries) {
      if (used.has(first.id) || !first.user.profile) continue;
      const tolerance = Math.min(600,200+50*Math.floor((now.getTime()-first.createdAt.getTime())/15_000));
      const second = entries.find((e) => !used.has(e.id) && e.userId !== first.userId && e.difficulty === first.difficulty &&
        e.user.profile && Math.abs(e.user.profile.rating-first.user.profile!.rating) <= tolerance);
      if (!second) continue;
      if (await tx.activeDuelSeat.count({ where: { userId: { in: [first.userId,second.userId] } } }) || await tx.tournamentSeat.count({where:{userId:{in:[first.userId,second.userId]}}})) continue;
      if (await tx.duel.count({ where: { state: { in: ["waiting","countdown","active","judging_pending"] } } }) >= 100) break;
      const { id } = await createPinnedDuel(tx,first.userId,{ difficulty: first.difficulty,idempotencyKey: "ranked:"+first.id },now,gate,second.userId);
      await tx.rankedQueue.updateMany({ where: { id: { in: [first.id,second.id] } }, data: { state: "matched",duelId: id } });
      used.add(first.id); used.add(second.id);
    }
  }, { timeout: 10_000 });
}
