import "server-only";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { dbNow } from "./duels";
import type { SkillsDTO, TopicMetric } from "@/lib/validation/insights";

async function limitInsights(userId: string) {
  const allowed = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421,7)`;
    const now = await dbNow(tx), action = "insights";
    const old = await tx.duelLimit.findUnique({ where: { userId_action: { userId, action } } });
    const fresh = !old || now.getTime() - old.windowAt.getTime() >= 60_000;
    const count = fresh ? 1 : old.count + 1;
    await tx.duelLimit.upsert({ where: { userId_action: { userId, action } },
      create: { userId, action, count, windowAt: now }, update: { count, ...(fresh ? { windowAt: now } : {}) } });
    return count <= 60;
  });
  if (!allowed) throw new ApiError(429, "rate_limited", "Insight refresh limit reached. Try again shortly.");
}

/** Counts finalized user Submit verdicts, never samples, pending jobs or infrastructure failures. */
export async function getSkills(userId: string): Promise<SkillsDTO> {
  await limitInsights(userId);
  return prisma.$transaction(async tx => {
    const now = await dbNow(tx);
    const problems = await tx.problem.findMany({ where: { isActive: true }, orderBy: { ordinal: "asc" },
      select: { id: true, slug: true, title: true, topic: true, difficulty: true } });
    const aggregates = await tx.$queryRaw<{ problemId: string; attempts: bigint; accepted: bigint; lastAt: Date }[]>`
      SELECT s."problemId", count(*) AS attempts,
        count(*) FILTER (WHERE s.verdict = 'accepted') AS accepted, max(s."finishedAt") AS "lastAt"
      FROM submission s JOIN problem p ON p.id = s."problemId"
      WHERE s."userId" = ${userId} AND p."isActive" = true
        AND s.mode = 'submit' AND s.status = 'done' AND s."finishedAt" IS NOT NULL
        AND s.verdict IN ('accepted','wrong_answer','time_limit','memory_limit','runtime_error','compile_error')
      GROUP BY s."problemId"`;
    const byProblem = new Map(aggregates.map(r => [r.problemId, r]));
    const topics: TopicMetric[] = [];
    for (const problem of problems) {
      let topic = topics.find(t => t.topic === problem.topic);
      if (!topic) {
        topic = { topic: problem.topic, attempts: 0, accepted: 0, attemptedProblems: 0, solvedProblems: 0,
          totalProblems: 0, acceptanceRate: null, lastAttemptAt: null };
        topics.push(topic);
      }
      topic.totalProblems++;
      const row = byProblem.get(problem.id);
      if (!row) continue;
      topic.attempts += Number(row.attempts);
      topic.accepted += Number(row.accepted);
      topic.attemptedProblems++;
      if (Number(row.accepted) > 0) topic.solvedProblems++;
      const at = row.lastAt.toISOString();
      if (!topic.lastAttemptAt || at > topic.lastAttemptAt) topic.lastAttemptAt = at;
    }
    for (const topic of topics) topic.acceptanceRate = topic.attempts ? Math.round(100 * topic.accepted / topic.attempts) : null;
    const unsolved = problems.filter(p => !byProblem.get(p.id)?.accepted);
    const review = unsolved.length === 0;
    const candidates = [...(review ? problems : unsolved)].sort((a, b) => {
      const ar = byProblem.get(a.id), br = byProblem.get(b.id);
      // Revisit attempted unsolved problems first, then cover unseen topics in catalog order.
      if (!review && !!ar !== !!br) return ar ? -1 : 1;
      if (review) return (ar?.lastAt.getTime() ?? 0) - (br?.lastAt.getTime() ?? 0);
      const at = topics.find(t => t.topic === a.topic)!, bt = topics.find(t => t.topic === b.topic)!;
      return at.solvedProblems / at.totalProblems - bt.solvedProblems / bt.totalProblems;
    });
    const seen = new Set<string>();
    const recommendations = candidates.filter(p => {
      if (seen.has(p.topic)) return false;
      seen.add(p.topic); return true;
    }).slice(0, 3).map(p => ({ slug: p.slug, title: p.title, topic: p.topic, difficulty: p.difficulty,
      reason: review ? "All catalog problems solved. Review a least-recently practiced problem."
        : byProblem.has(p.id) ? "You submitted this problem but have no accepted Submit yet."
        : "An unsolved problem to broaden your topic coverage." }));
    const recent = await tx.submission.findMany({ where: { userId, mode: "submit", status: "done", finishedAt: { not: null },
      verdict: { in: ["accepted","wrong_answer","time_limit","memory_limit","runtime_error","compile_error"] }, problem: { isActive: true } },
      orderBy: [{ finishedAt: "desc" }, { id: "desc" }], take: 5,
      select: { id: true, verdict: true, finishedAt: true, problem: { select: { slug: true, title: true } } } });
    return { generatedAt: now.toISOString(),
      totals: { attempts: topics.reduce((n,t) => n+t.attempts,0), accepted: topics.reduce((n,t) => n+t.accepted,0),
        solvedProblems: topics.reduce((n,t) => n+t.solvedProblems,0), totalProblems: problems.length },
      topics, recommendations, recent: recent.map(r => ({ id: r.id, slug: r.problem.slug, title: r.problem.title,
        verdict: r.verdict as SkillsDTO["recent"][number]["verdict"], at: r.finishedAt!.toISOString() })) };
  }, { isolationLevel: "RepeatableRead", timeout: 10_000 });
}
