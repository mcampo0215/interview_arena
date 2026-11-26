import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { recordJudgedSubmit } from "./progress";
import type { SampleResult, Verdict } from "@/lib/validation/submission";

export async function claimJob(runtimeVersion: string, policyVersion: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 3)`;
    const rows = await tx.$queryRaw<{ submissionId: string }[]>`
      SELECT j."submissionId" FROM "submission_job" j
      JOIN "submission" s ON s."id" = j."submissionId"
      WHERE j."completedAt" IS NULL AND j."leaseToken" IS NULL AND j."availableAt" <= now()
        AND s."status" = 'queued'
        AND NOT EXISTS (SELECT 1 FROM "submission" other WHERE other."userId" = s."userId" AND other."status" = 'running')
      ORDER BY s."receivedAt", s."id" FOR UPDATE OF j SKIP LOCKED LIMIT 1`;
    if (!rows.length) return null;
    const id = rows[0].submissionId;
    const token = randomUUID();
    await tx.submissionJob.update({ where: { submissionId: id }, data: {
      leaseToken: token, leaseUntil: new Date(Date.now() + 30_000), attempts: { increment: 1 } } });
    const submission = await tx.submission.update({ where: { id }, data: { status: "running", startedAt: new Date() },
      include: { source: true, suite: true } });
    // Pinned runtime mismatch is an infrastructure failure, never rejudge with another policy silently.
    return { submission, token, compatible: submission.runtimeVersion === runtimeVersion && submission.policyVersion === policyVersion };
  });
}
export async function renewLease(id: string, token: string): Promise<boolean> {
  const result = await prisma.submissionJob.updateMany({
    where: { submissionId: id, leaseToken: token, completedAt: null, leaseUntil: { gt: new Date() } },
    data: { leaseUntil: new Date(Date.now() + 30_000) },
  });
  return result.count === 1;
}
export async function finalizeJob(id: string, token: string, verdict: Verdict, samples: SampleResult[] = []): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ attempts: number; leaseToken: string | null; valid: boolean; completedAt: Date | null }[]>`
      SELECT "attempts", "leaseToken", "completedAt", ("leaseUntil" > now()) AS valid
      FROM "submission_job" WHERE "submissionId" = ${id} FOR UPDATE`;
    const job = locked[0];
    if (!job || job.completedAt || job.leaseToken !== token || !job.valid) return false;
    if (verdict === "internal_error" && job.attempts < 3) {
      await tx.submissionJob.update({ where: { submissionId: id }, data: { leaseToken: null, leaseUntil: null,
        availableAt: new Date(Date.now() + job.attempts * 1000) } });
      await tx.submission.update({ where: { id }, data: { status: "queued" } });
      return true;
    }
    const submission = await tx.submission.update({ where: { id }, data: { status: "done", verdict, finishedAt: new Date() } });
    if (samples.length && verdict !== "internal_error") {
      await tx.submissionSampleResult.createMany({ data: samples.map((sample) => ({ ...sample, submissionId: id })) });
    }
    await tx.submissionJob.update({ where: { submissionId: id }, data: {
      completedAt: new Date(), leaseToken: null, leaseUntil: null } });
    if (submission.mode === "submit" && verdict !== "internal_error") {
      await recordJudgedSubmit(submission.userId, submission.problemId,
        { accepted: verdict === "accepted", submissionId: id }, tx);
    }
    return true;
  });
}
/** Call only after broker health confirms the previous sandbox has finished and cleanup completed. */
export async function recoverExpiredJobs() {
  await prisma.$transaction(async (tx) => {
    const jobs = await tx.$queryRaw<{ submissionId: string; attempts: number }[]>`
      SELECT "submissionId", "attempts" FROM "submission_job"
      WHERE "completedAt" IS NULL AND "leaseUntil" < now() FOR UPDATE SKIP LOCKED`;
    // Readiness must use the same DB clock as claims; Windows/WSL skew can otherwise hide a reclaimed job.
    const [clock] = await tx.$queryRaw<{ at: Date }[]>`SELECT clock_timestamp()::timestamptz(3) AS at`;
    for (const job of jobs) {
      const exhausted = job.attempts >= 3;
      await tx.submissionJob.update({ where: { submissionId: job.submissionId }, data: {
        leaseToken: null, leaseUntil: null, completedAt: exhausted ? clock.at : null, availableAt: clock.at } });
      await tx.submission.update({ where: { id: job.submissionId }, data: exhausted
        ? { status: "done", verdict: "internal_error", finishedAt: clock.at } : { status: "queued" } });
    }
  });
}
export async function purgeExpiredSources() {
  await prisma.$transaction(async (tx) => {
    const expired = await tx.submissionSource.findMany({ where: { expiresAt: { lte: new Date() } }, select: { submissionId: true } });
    const ids = expired.map((row) => row.submissionId);
    await tx.submissionSampleResult.updateMany({ where: { submissionId: { in: ids } },
      data: { actual: null, diagnostic: null, stdout: null, stderr: null } });
    await tx.submissionSource.deleteMany({ where: { submissionId: { in: ids } } });
  });
}
