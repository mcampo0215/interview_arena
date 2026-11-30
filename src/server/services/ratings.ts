import "server-only";
import type { Duel, Prisma } from "@/generated/prisma/client";
export function eloDelta(winner: number, loser: number): number {
  const expected = 1 / (1 + 10 ** ((loser - winner) / 400));
  return Math.max(1, Math.round(32 * (1 - expected)));
}
/** Called only while holding the duel row lock, in the terminal-result transaction. */
export async function recordRankedResult(tx: Prisma.TransactionClient, duel: Duel, now: Date) {
  if (duel.kind !== "ranked" || duel.state !== "completed") return;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 7)`;
  const existing = await tx.ratingEvent.count({ where: { duelId: duel.id } });
  if (existing === 2) return;
  if (existing) throw new Error("Incomplete rating ledger");
  const players = await tx.duelParticipant.findMany({ where: { duelId: duel.id }, select: { userId: true }, orderBy: { userId: "asc" } });
  if (players.length !== 2) throw new Error("Invalid ranked participants");
  const profiles = await tx.$queryRaw<{ userId: string; rating: number }[]>`
    SELECT "userId",rating FROM profile WHERE "userId" IN (${players[0].userId},${players[1].userId}) ORDER BY "userId" FOR UPDATE`;
  if (profiles.length !== 2) throw new Error("Missing ranked profile");
  const winner = profiles.find((p) => p.userId === duel.winnerId);
  const loser = profiles.find((p) => p.userId !== duel.winnerId);
  const change = winner && loser ? eloDelta(winner.rating, loser.rating) : 0;
  for (const player of profiles) {
    const outcome = !duel.winnerId ? "Draw" : player.userId === duel.winnerId ? "Win" : "Loss";
    const delta = outcome === "Draw" ? 0 : outcome === "Win" ? change : -Math.min(player.rating, change);
    const previous = await tx.rankedStats.findUnique({ where: { userId: player.userId } });
    const streak = outcome === "Draw" ? 0 : outcome === "Win" ? Math.max(0, previous?.streak ?? 0) + 1 : Math.min(0, previous?.streak ?? 0) - 1;
    await tx.profile.update({ where: { userId: player.userId }, data: { rating: player.rating + delta } });
    await tx.ratingEvent.create({ data: { duelId: duel.id, userId: player.userId, before: player.rating, after: player.rating + delta, delta, outcome, createdAt: now } });
    const increment = { wins: outcome === "Win" ? 1 : 0, losses: outcome === "Loss" ? 1 : 0, draws: outcome === "Draw" ? 1 : 0 };
    await tx.rankedStats.upsert({ where: { userId: player.userId },
      create: { userId: player.userId, ...increment, streak, bestWinStreak: Math.max(0, streak) },
      update: { wins: { increment: increment.wins }, losses: { increment: increment.losses }, draws: { increment: increment.draws },
        streak, bestWinStreak: Math.max(previous?.bestWinStreak ?? 0, streak) } });
  }
}
