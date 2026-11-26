CREATE TABLE "duel" (
  "id" TEXT PRIMARY KEY, "creatorId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "idempotencyKey" TEXT NOT NULL, "inviteCode" TEXT NOT NULL UNIQUE,
  "difficulty" "Difficulty" NOT NULL, "problemId" TEXT NOT NULL REFERENCES "problem"("id"),
  "suiteHash" TEXT NOT NULL REFERENCES "judge_suite"("hash"), "publicProblem" JSONB NOT NULL,
  "runtimeVersion" TEXT NOT NULL, "policyVersion" TEXT NOT NULL,
  "state" TEXT NOT NULL DEFAULT 'waiting', "sequence" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(), "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "startsAt" TIMESTAMPTZ(3), "deadlineAt" TIMESTAMPTZ(3), "finishedAt" TIMESTAMPTZ(3),
  "winnerId" TEXT, "reason" TEXT,
  UNIQUE ("creatorId","idempotencyKey"),
  CHECK ("state" IN ('waiting','countdown','active','judging_pending','completed','cancelled')),
  CHECK ("sequence">0),
  CHECK (("state" IN ('completed','cancelled')) = ("finishedAt" IS NOT NULL)),
  CHECK ("winnerId" IS NULL OR "state"='completed'),
  CHECK ("startsAt" IS NULL OR ("deadlineAt" IS NOT NULL AND "deadlineAt">"startsAt"))
);
CREATE INDEX "duel_state_deadlineAt_idx" ON "duel"("state","deadlineAt");
CREATE TABLE "duel_participant" (
  "duelId" TEXT NOT NULL REFERENCES "duel"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "seat" INTEGER NOT NULL CHECK ("seat" IN (0,1)),
  "connected" BOOLEAN NOT NULL DEFAULT false, "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY ("duelId","userId"), UNIQUE ("duelId","seat")
);
ALTER TABLE "duel" ADD CONSTRAINT "duel_winner_participant_fkey" FOREIGN KEY ("id","winnerId")
  REFERENCES "duel_participant"("duelId","userId") DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE "active_duel_seat" (
  "userId" TEXT PRIMARY KEY REFERENCES "user"("id") ON DELETE CASCADE,
  "duelId" TEXT NOT NULL REFERENCES "duel"("id") ON DELETE CASCADE
);
CREATE INDEX "active_duel_seat_duelId_idx" ON "active_duel_seat"("duelId");
CREATE TABLE "duel_event" (
  "duelId" TEXT NOT NULL REFERENCES "duel"("id") ON DELETE CASCADE, "sequence" INTEGER NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('room_created','match_found','match_started','judging_pending','ran_tests','submitted','reconnected','disconnected','match_ended')),
  "actorId" TEXT, "at" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY ("duelId","sequence")
);
CREATE TABLE "realtime_control" ("id" TEXT PRIMARY KEY CHECK ("id"='local'), "heartbeatAt" TIMESTAMPTZ(3) NOT NULL);
CREATE TABLE "duel_limit" (
  "userId" TEXT NOT NULL REFERENCES "user"("id") ON DELETE CASCADE, "action" TEXT NOT NULL,
  "windowAt" TIMESTAMPTZ(3) NOT NULL, "count" INTEGER NOT NULL, PRIMARY KEY ("userId","action")
);
ALTER TABLE "submission" ADD COLUMN "duelId" TEXT REFERENCES "duel"("id");
ALTER TABLE "submission" ADD CONSTRAINT "submission_duel_participant_fkey" FOREIGN KEY ("duelId","userId")
  REFERENCES "duel_participant"("duelId","userId") ON DELETE CASCADE;
CREATE INDEX "submission_duelId_receivedAt_idx" ON "submission"("duelId","receivedAt");
