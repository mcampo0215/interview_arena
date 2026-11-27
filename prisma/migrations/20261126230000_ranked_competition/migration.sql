ALTER TABLE duel ADD COLUMN kind TEXT NOT NULL DEFAULT 'private' CHECK (kind IN ('private','ranked'));
CREATE TABLE ranked_queue (
  id TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "sessionId" TEXT NOT NULL REFERENCES session(id) ON DELETE CASCADE,
  difficulty "Difficulty" NOT NULL, state TEXT NOT NULL DEFAULT 'waiting' CHECK(state IN ('waiting','matched','cancelled','expired')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(), "heartbeatAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  "duelId" TEXT REFERENCES duel(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX ranked_queue_one_waiter ON ranked_queue("userId") WHERE state='waiting';
CREATE INDEX ranked_queue_state_createdAt_idx ON ranked_queue(state,"createdAt");
CREATE TABLE ranked_stats (
  "userId" TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  wins INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0, draws INTEGER NOT NULL DEFAULT 0,
  streak INTEGER NOT NULL DEFAULT 0, "bestWinStreak" INTEGER NOT NULL DEFAULT 0,
  CHECK(wins>=0 AND losses>=0 AND draws>=0 AND "bestWinStreak">=0)
);
CREATE TABLE rating_event (
  id SERIAL PRIMARY KEY, "duelId" TEXT NOT NULL REFERENCES duel(id) ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  before INTEGER NOT NULL CHECK(before>=0), after INTEGER NOT NULL CHECK(after>=0), delta INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK(outcome IN ('Win','Loss','Draw')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  UNIQUE("duelId","userId"), CHECK(after=before+delta),
  FOREIGN KEY("duelId","userId") REFERENCES duel_participant("duelId","userId") ON DELETE CASCADE
);
CREATE INDEX rating_event_userId_id_idx ON rating_event("userId",id);
CREATE FUNCTION protect_rating_ledger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' AND pg_trigger_depth()>1 THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Rating ledger is immutable';
END; $$;
CREATE TRIGGER immutable_rating_event BEFORE UPDATE OR DELETE ON rating_event FOR EACH ROW EXECUTE FUNCTION protect_rating_ledger();
CREATE TABLE user_achievement (
  "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE, key TEXT NOT NULL,
  "earnedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(), PRIMARY KEY("userId",key)
);
