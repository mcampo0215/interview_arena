-- CreateTable
CREATE TABLE "judge_suite" (
    "hash" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "judge_suite_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "submission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "suiteHash" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'python',
    "idempotencyKey" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "runtimeVersion" TEXT NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "verdict" TEXT,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submission_source" (
    "submissionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "submission_source_pkey" PRIMARY KEY ("submissionId")
);

-- CreateTable
CREATE TABLE "submission_job" (
    "submissionId" TEXT NOT NULL,
    "availableAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "leaseToken" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "submission_job_pkey" PRIMARY KEY ("submissionId")
);

-- CreateTable
CREATE TABLE "submission_sample_result" (
    "submissionId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "outcome" TEXT NOT NULL,
    "actual" TEXT,
    "diagnostic" TEXT,
    "stdout" TEXT,
    "stderr" TEXT,

    CONSTRAINT "submission_sample_result_pkey" PRIMARY KEY ("submissionId","ordinal")
);

-- CreateTable
CREATE TABLE "judge_control" (
    "id" TEXT NOT NULL DEFAULT 'local',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "runtimeVersion" TEXT NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "heartbeatAt" TIMESTAMP(3),

    CONSTRAINT "judge_control_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "submission_userId_receivedAt_idx" ON "submission"("userId", "receivedAt");

-- CreateIndex
CREATE INDEX "submission_status_receivedAt_idx" ON "submission"("status", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "submission_userId_idempotencyKey_key" ON "submission"("userId", "idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "submission_id_userId_problemId_key" ON "submission"("id", "userId", "problemId");

-- CreateIndex
CREATE INDEX "submission_source_expiresAt_idx" ON "submission_source"("expiresAt");

-- CreateIndex
CREATE INDEX "submission_job_completedAt_availableAt_idx" ON "submission_job"("completedAt", "availableAt");

-- AddForeignKey
ALTER TABLE "submission" ADD CONSTRAINT "submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission" ADD CONSTRAINT "submission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "problem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission" ADD CONSTRAINT "submission_suiteHash_fkey" FOREIGN KEY ("suiteHash") REFERENCES "judge_suite"("hash") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_source" ADD CONSTRAINT "submission_source_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_job" ADD CONSTRAINT "submission_job_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_sample_result" ADD CONSTRAINT "submission_sample_result_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Phase 3 invariants not expressible in Prisma.
ALTER TABLE "submission" ADD CHECK ("mode" IN ('run','submit') AND "language" = 'python');
ALTER TABLE "submission" ADD CHECK ("status" IN ('queued','running','done'));
ALTER TABLE "submission" ADD CHECK (("status" = 'done') = ("verdict" IS NOT NULL AND "finishedAt" IS NOT NULL));
ALTER TABLE "submission" ADD CHECK ("verdict" IS NULL OR "verdict" IN ('accepted','wrong_answer','time_limit','memory_limit','runtime_error','compile_error','internal_error'));
ALTER TABLE "submission_source" ADD CHECK (octet_length("code") BETWEEN 1 AND 32768);
ALTER TABLE "submission_job" ADD CHECK ("attempts" BETWEEN 0 AND 3);
ALTER TABLE "submission_job" ADD CHECK (("leaseToken" IS NULL) = ("leaseUntil" IS NULL));
ALTER TABLE "judge_control" ADD CHECK ("id" = 'local');
ALTER TABLE "submission_sample_result" ADD CHECK ("ordinal" >= 0 AND octet_length(COALESCE("actual",'')) <= 16384 AND octet_length(COALESCE("stdout",'')) <= 8192 AND octet_length(COALESCE("stderr",'')) <= 8192 AND octet_length(COALESCE("diagnostic",'')) <= 1024);
ALTER TABLE "user_problem_progress" ADD CONSTRAINT "progress_submission_owner_problem_fkey"
 FOREIGN KEY ("bestSubmissionId","userId","problemId") REFERENCES "submission"("id","userId","problemId") DEFERRABLE INITIALLY DEFERRED;
CREATE FUNCTION reject_judge_suite_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Judge suites are immutable'; END;
$$;
CREATE TRIGGER judge_suite_immutable BEFORE UPDATE OR DELETE ON "judge_suite"
 FOR EACH ROW EXECUTE FUNCTION reject_judge_suite_mutation();
