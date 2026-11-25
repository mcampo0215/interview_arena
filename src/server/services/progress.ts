import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import type { ProgressEntryDTO } from "@/types/api";

/** The caller's own progress. userId always comes from the session. */
export async function listProgress(userId: string): Promise<ProgressEntryDTO[]> {
  const rows = await prisma.userProblemProgress.findMany({
    where: { userId, problem: { isActive: true } },
    orderBy: { problem: { ordinal: "asc" } },
    select: { status: true, attempts: true, solvedAt: true, updatedAt: true, problem: { select: { slug: true } } },
  });
  return rows.map((row) => ({
    slug: row.problem.slug,
    status: row.status,
    attempts: row.attempts,
    solvedAt: row.solvedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

/**
 * Records a judged submit for a user (called by the judge from Phase 3, never by clients). One atomic statement,
 * so concurrent results cannot lose attempts, and "solved" never downgrades to "attempted".
 */
export async function recordJudgedSubmit(
  userId: string,
  problemId: string,
  result: { accepted: boolean; submissionId?: string },
  tx: Prisma.TransactionClient = prisma,
): Promise<void> {
  const status = result.accepted ? "solved" : "attempted";
  const solvedAt = result.accepted ? new Date() : null;
  const submissionId = result.accepted ? (result.submissionId ?? null) : null;
  await tx.$executeRaw`
    INSERT INTO "user_problem_progress" ("userId", "problemId", "status", "attempts", "bestSubmissionId", "solvedAt", "createdAt", "updatedAt")
    VALUES (${userId}, ${problemId}, ${status}::"ProgressStatus", 1, ${submissionId}, ${solvedAt}, now(), now())
    ON CONFLICT ("userId", "problemId") DO UPDATE SET
      "attempts" = "user_problem_progress"."attempts" + 1,
      "status" = CASE WHEN "user_problem_progress"."status" = 'solved' OR EXCLUDED."status" = 'solved'
                      THEN 'solved'::"ProgressStatus" ELSE 'attempted'::"ProgressStatus" END,
      "solvedAt" = COALESCE("user_problem_progress"."solvedAt", EXCLUDED."solvedAt"),
      "bestSubmissionId" = COALESCE("user_problem_progress"."bestSubmissionId", EXCLUDED."bestSubmissionId"),
      "updatedAt" = now()`;
}
