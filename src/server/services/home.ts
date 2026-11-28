import "server-only";
import { prisma } from "@/server/db/client";
import { dbNow } from "./duels";
import type { HomeDTO } from "@/lib/validation/insights";

/** Public catalog and published tournament schedule only. Never queries accounts, practice or private duels. */
export async function getHome(): Promise<HomeDTO> {
  return prisma.$transaction(async tx => {
    const now = await dbNow(tx);
    const problems = await
      tx.problem.findMany({ where: { isActive: true }, orderBy: { ordinal: "asc" },
        select: { slug: true, title: true, summary: true, topic: true, difficulty: true, estimatedMinutes: true } });
    const tournaments = await
      tx.tournament.findMany({ where: { OR: [{ state: { in: ["live","paused"] } },
        { state: "registration", startsAt: { gt: now } }] }, orderBy: [{ startsAt: "asc" }, { id: "asc" }], take: 4,
        select: { id: true, name: true, state: true, startsAt: true, difficulty: true } });

    return { generatedAt: now.toISOString(), problemCount: problems.length, topicCount: new Set(problems.map(p => p.topic)).size,
      featured: problems[0] ?? null, tournaments: tournaments.map(t => ({ ...t, startsAt: t.startsAt.toISOString() })) };
  }, { isolationLevel: "RepeatableRead" });
}
