import "server-only";
import { prisma } from "@/server/db/client";
import { dbNow } from "./duels";
/** Local operator-only aggregate snapshot. No HTTP route, account IDs, source or credentials. */
export async function getOperationalStatus() {
  return prisma.$transaction(async tx => {
    const now = await dbNow(tx);
    const judge = await tx.judgeControl.findUnique({ where: { id: "local" }, select: { enabled: true, heartbeatAt: true } });
    const realtime = await tx.realtimeControl.findUnique({ where: { id: "local" }, select: { heartbeatAt: true } });
    const queued = await tx.submission.count({ where: { status: "queued" } });
    const running = await tx.submission.count({ where: { status: "running" } });
    const expiredLeases = await tx.submissionJob.count({ where: { completedAt: null, leaseUntil: { lt: now } } });
    const errors = await tx.submission.count({ where: { status: "done", verdict: "internal_error", finishedAt: { gte: new Date(now.getTime()-86400_000) } } });
    const overdue = await tx.submissionSource.count({ where: { expiresAt: { lte: now } } });
    const oldest = await tx.submission.aggregate({ where: { status: "queued" }, _min: { receivedAt: true } });
    const waiting = await tx.rankedQueue.count({ where: { state: "waiting" } });
    const activeDuels = await tx.duel.count({ where: { state: { in: ["waiting","countdown","active","judging_pending"] } } });
    const paused = await tx.tournament.count({ where: { state: "paused" } });
    const age = (at?: Date | null) => at ? Math.max(0, Math.floor((now.getTime()-at.getTime())/1000)) : null;
    const judgeAge = age(judge?.heartbeatAt), realtimeAge = age(realtime?.heartbeatAt);
    return { generatedAt: now.toISOString(), database: "reachable" as const,
      judge: { activated: judge?.enabled ?? false, heartbeatAgeSeconds: judgeAge,
        healthy: !!judge?.enabled && judgeAge !== null && judgeAge < 20 },
      realtime: { heartbeatAgeSeconds: realtimeAge, healthy: realtimeAge !== null && realtimeAge < 15 },
      queue: { queued, running, expiredLeases, oldestWaitSeconds: age(oldest._min.receivedAt), internalErrorsLast24Hours: errors },
      retention: { overdueSources: overdue, actionNeeded: overdue > 0 },
      competition: { waitingTickets: waiting, activeDuels, pausedTournaments: paused } };
  }, { isolationLevel: "RepeatableRead", timeout: 10_000 });
}
