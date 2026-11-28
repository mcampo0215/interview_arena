import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { authorizeDuelSubmission, duelEvent, dbNow } from "./duels";
import { env } from "@/server/env";
import { ApiError } from "@/server/api/handler";
import type { SubmissionInput, SubmissionDTO, Verdict } from "@/lib/validation/submission";

export async function getSubmission(userId: string, id: string): Promise<SubmissionDTO> {
  return prisma.$transaction(async tx => {
    const now = await dbNow(tx);
    const row = await tx.submission.findFirst({
      where: { id, userId },
      select: { id: true, mode: true, status: true, verdict: true, receivedAt: true, startedAt: true, finishedAt: true,
        source: { select: { expiresAt: true } } },
    });
    if (!row) throw new ApiError(404, "not_found", "Submission not found.");
    const disclose = !!row.source && row.source.expiresAt > now;
    // Do not select expired diagnostic text, even while the cleanup worker is offline.
    const samples = disclose
      ? await tx.submissionSampleResult.findMany({ where: { submissionId: id }, orderBy: { ordinal: "asc" },
          select: { ordinal: true, outcome: true, actual: true, diagnostic: true, stdout: true, stderr: true } })
      : (await tx.submissionSampleResult.findMany({ where: { submissionId: id }, orderBy: { ordinal: "asc" },
          select: { ordinal: true, outcome: true } })).map(sample => ({ ...sample, actual: null, diagnostic: null, stdout: null, stderr: null }));
    return { id: row.id, mode: row.mode as "run" | "submit", status: row.status as SubmissionDTO["status"],
      verdict: row.verdict as Verdict | null, receivedAt: row.receivedAt.toISOString(),
      startedAt: row.startedAt?.toISOString() ?? null, finishedAt: row.finishedAt?.toISOString() ?? null, samples };
  }, { isolationLevel: "RepeatableRead" });
}

export async function createSubmission(userId: string, input: SubmissionInput): Promise<{ id: string; status: string; replayed: boolean }> {
  // Preserve Phase 3 practice keys across this upgrade; duel keys also bind the room.
  const settings = [input.slug, input.language, input.code, input.mode];
  if (input.duelId) settings.push(input.duelId);
  const requestHash = createHash("sha256").update(JSON.stringify(settings)).digest("hex");
  return prisma.$transaction(async (tx) => {
    // Admission is short and serialized so quota checks cannot oversubscribe.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421, 1)`;
    const existing = await tx.submission.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } } });
    if (existing) {
      if (existing.requestHash !== requestHash) throw new ApiError(409, "conflict", "This request key was used for different code or settings.");
      return { id: existing.id, status: existing.status, replayed: true };
    }
    const gate = await tx.judgeControl.findUnique({ where: { id: "local" } });
    if (!gate?.enabled || !gate.heartbeatAt || Date.now() - gate.heartbeatAt.getTime() > 20_000) {
      throw new ApiError(503, "service_unavailable", "The judge is unavailable. Your code has not been queued.");
    }
    const match = input.duelId ? await authorizeDuelSubmission(tx, userId, input.duelId, input.slug) : null;
    if (match && (match.duel.runtimeVersion !== gate.runtimeVersion || match.duel.policyVersion !== gate.policyVersion)) {
      throw new ApiError(503, "service_unavailable", "The duel's pinned judge is unavailable.");
    }
    const problem = match ? { id: match.duel.problemId, suiteHash: match.duel.suiteHash } : await tx.problem.findFirst({ where: { slug: input.slug, isActive: true }, select: { id: true, suiteHash: true } });
    if (!problem) throw new ApiError(404, "not_found", "Problem not found.");
    const suite = await tx.judgeSuite.findUnique({ where: { hash: problem.suiteHash }, select: { problemId: true } });
    if (!suite || suite.problemId !== problem.id) throw new ApiError(503, "service_unavailable", "The judge suite is unavailable.");
    const outstanding = await tx.submission.count({ where: { userId, status: { not: "done" } } });
    const minute = await tx.submission.count({ where: { userId, receivedAt: { gt: new Date(Date.now() - 60_000) } } });
    const hour = await tx.submission.count({ where: { userId, receivedAt: { gt: new Date(Date.now() - 3600_000) } } });
    if (outstanding >= 3 || minute >= 10 || hour >= 100) throw new ApiError(429, "rate_limited", "Submission limit reached. Try again shortly.");
    if (await tx.submission.count({ where: { status: { not: "done" } } }) >= 100) {
      throw new ApiError(503, "service_unavailable", "The judge queue is full. Try again shortly.");
    }
    const id = randomUUID();
    await tx.submission.create({ data: {
      id, userId, duelId: input.duelId, problemId: problem.id, suiteHash: problem.suiteHash, mode: input.mode, language: input.language,
      idempotencyKey: input.idempotencyKey, requestHash, runtimeVersion: gate.runtimeVersion, policyVersion: gate.policyVersion,
      source: { create: { code: input.code, expiresAt: new Date(Date.now() + env.SOURCE_RETENTION_DAYS * 86400_000) } },
      job: { create: {} },
    } });
    // The BFF and WSL clocks can differ slightly. Queue readiness and receipt ordering use the database clock.
    // Recheck the DB clock immediately before enqueueing while still holding the match lock.
    if (match) {
      const [receipt] = await tx.$queryRaw<{ at: Date }[]>`SELECT clock_timestamp()::timestamptz(3) AS at`;
      if (receipt.at >= match.duel.deadlineAt!) throw new ApiError(409, "conflict", "The duel deadline has passed.");
      await tx.submission.update({ where: { id }, data: { receivedAt: receipt.at } });
      await duelEvent(tx, match.duel.id, input.mode === "run" ? "ran_tests" : "submitted", userId);
    } else {
      await tx.$executeRaw`UPDATE "submission" SET "receivedAt" = clock_timestamp() WHERE "id" = ${id}`;
    }
    await tx.$executeRaw`UPDATE "submission_job" SET "availableAt" = clock_timestamp() WHERE "submissionId" = ${id}`;
    return { id, status: "queued", replayed: false };
  });
}
