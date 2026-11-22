-- CreateEnum
CREATE TYPE "Difficulty" AS ENUM ('Easy', 'Medium', 'Hard');

-- CreateEnum
CREATE TYPE "ProgressStatus" AS ENUM ('attempted', 'solved');

-- CreateTable
CREATE TABLE "problem" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" "Difficulty" NOT NULL,
    "estimatedMinutes" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "statement" TEXT[],
    "constraints" TEXT[],
    "hints" TEXT[],
    "starterCode" TEXT NOT NULL,
    "entryPoint" TEXT NOT NULL,
    "argOrder" TEXT[],
    "argTypes" JSONB NOT NULL,
    "returnType" TEXT NOT NULL,
    "comparator" JSONB NOT NULL,
    "timeLimitMs" INTEGER NOT NULL,
    "memoryLimitMb" INTEGER NOT NULL,
    "suiteHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "problem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_case" (
    "id" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "isSample" BOOLEAN NOT NULL,
    "args" JSONB NOT NULL,
    "expected" JSONB NOT NULL,
    "displayInput" TEXT,
    "displayExpected" TEXT,
    "explanation" TEXT,

    CONSTRAINT "test_case_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_problem_progress" (
    "userId" TEXT NOT NULL,
    "problemId" TEXT NOT NULL,
    "status" "ProgressStatus" NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "bestSubmissionId" TEXT,
    "solvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_problem_progress_pkey" PRIMARY KEY ("userId","problemId")
);

-- CreateIndex
CREATE UNIQUE INDEX "problem_slug_key" ON "problem"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "problem_ordinal_key" ON "problem"("ordinal");

-- CreateIndex
CREATE INDEX "problem_isActive_ordinal_idx" ON "problem"("isActive", "ordinal");

-- CreateIndex
CREATE INDEX "test_case_problemId_isSample_idx" ON "test_case"("problemId", "isSample");

-- CreateIndex
CREATE UNIQUE INDEX "test_case_problemId_ordinal_key" ON "test_case"("problemId", "ordinal");

-- CreateIndex
CREATE INDEX "user_problem_progress_userId_updatedAt_idx" ON "user_problem_progress"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "test_case" ADD CONSTRAINT "test_case_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_problem_progress" ADD CONSTRAINT "user_problem_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_problem_progress" ADD CONSTRAINT "user_problem_progress_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Invariants Prisma cannot express.
ALTER TABLE "test_case" ADD CONSTRAINT "test_case_ordinal_nonnegative" CHECK ("ordinal" >= 0);
ALTER TABLE "test_case" ADD CONSTRAINT "test_case_sample_display" CHECK (NOT "isSample" OR ("displayInput" IS NOT NULL AND "displayExpected" IS NOT NULL));
ALTER TABLE "test_case" ADD CONSTRAINT "test_case_hidden_no_display" CHECK ("isSample" OR ("displayInput" IS NULL AND "displayExpected" IS NULL AND "explanation" IS NULL));
ALTER TABLE "problem" ADD CONSTRAINT "problem_limits_positive" CHECK ("timeLimitMs" > 0 AND "memoryLimitMb" > 0 AND "estimatedMinutes" > 0 AND "ordinal" >= 0);
ALTER TABLE "user_problem_progress" ADD CONSTRAINT "user_problem_progress_attempts_nonnegative" CHECK ("attempts" >= 0);
ALTER TABLE "user_problem_progress" ADD CONSTRAINT "user_problem_progress_solved_at" CHECK (("status" = 'solved') = ("solvedAt" IS NOT NULL));