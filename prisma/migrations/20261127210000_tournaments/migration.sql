ALTER TABLE duel DROP CONSTRAINT duel_kind_check;
ALTER TABLE duel ADD CONSTRAINT duel_kind_check CHECK(kind IN ('private','ranked','tournament'));
CREATE TABLE tournament (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, difficulty "Difficulty" NOT NULL,
 state TEXT NOT NULL DEFAULT 'registration' CHECK(state IN ('registration','live','paused','completed','cancelled')),
 "startsAt" TIMESTAMPTZ(3) NOT NULL, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
 "startedAt" TIMESTAMPTZ(3), "finishedAt" TIMESTAMPTZ(3), "pausedAt" TIMESTAMPTZ(3), "lastTickAt" TIMESTAMPTZ(3),
 "championEntryId" TEXT, reason TEXT, sequence INTEGER NOT NULL DEFAULT 1 CHECK(sequence>0),
 CHECK((state IN ('completed','cancelled')) = ("finishedAt" IS NOT NULL)),
 CHECK(state<>'completed' OR "championEntryId" IS NOT NULL)
);
CREATE INDEX tournament_state_startsAt_idx ON tournament(state,"startsAt");
CREATE TABLE tournament_entry (
 id TEXT PRIMARY KEY, "tournamentId" TEXT NOT NULL REFERENCES tournament(id) ON DELETE CASCADE,
 "userId" TEXT REFERENCES "user"(id) ON DELETE SET NULL,
 status TEXT NOT NULL CHECK(status IN ('registered','waitlist','withdrawn','seeded','eliminated','winner','no_show','not_selected')),
 place INTEGER CHECK(place BETWEEN 1 AND 8), seed INTEGER CHECK(seed BETWEEN 1 AND 8),
 "joinedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(), "checkedInAt" TIMESTAMPTZ(3),
 UNIQUE("tournamentId","userId"), UNIQUE("tournamentId",place), UNIQUE("tournamentId",seed),
 UNIQUE("tournamentId",id), CHECK(status<>'registered' OR place IS NOT NULL)
);
ALTER TABLE tournament ADD CONSTRAINT tournament_champion_fkey FOREIGN KEY(id,"championEntryId")
 REFERENCES tournament_entry("tournamentId",id) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE tournament_seat (
 "userId" TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
 "tournamentId" TEXT NOT NULL REFERENCES tournament(id) ON DELETE CASCADE,
 FOREIGN KEY("tournamentId","userId") REFERENCES tournament_entry("tournamentId","userId") DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX tournament_seat_tournamentId_idx ON tournament_seat("tournamentId");
CREATE TABLE tournament_match (
 id TEXT PRIMARY KEY, "tournamentId" TEXT NOT NULL REFERENCES tournament(id) ON DELETE CASCADE,
 round INTEGER NOT NULL CHECK(round BETWEEN 0 AND 2), position INTEGER NOT NULL CHECK(position>=0 AND position<(4 >> round)),
 state TEXT NOT NULL DEFAULT 'waiting_players' CHECK(state IN ('waiting_players','ready','active','completed','paused')),
 "aEntryId" TEXT, "bEntryId" TEXT, "winnerEntryId" TEXT,
 "aReadyAt" TIMESTAMPTZ(3), "bReadyAt" TIMESTAMPTZ(3), "readyBy" TIMESTAMPTZ(3),
 reason TEXT, "attemptCount" INTEGER NOT NULL DEFAULT 0 CHECK("attemptCount" BETWEEN 0 AND 3),
 UNIQUE("tournamentId",round,position), UNIQUE("tournamentId",id),
 FOREIGN KEY("tournamentId","aEntryId") REFERENCES tournament_entry("tournamentId",id),
 FOREIGN KEY("tournamentId","bEntryId") REFERENCES tournament_entry("tournamentId",id),
 FOREIGN KEY("tournamentId","winnerEntryId") REFERENCES tournament_entry("tournamentId",id),
 CHECK("aEntryId" IS NULL OR "bEntryId" IS NULL OR "aEntryId"<>"bEntryId"),
 CHECK(state NOT IN ('ready','active','completed') OR ("aEntryId" IS NOT NULL AND "bEntryId" IS NOT NULL)),
 CHECK((state='completed') = ("winnerEntryId" IS NOT NULL)),
 CHECK("winnerEntryId" IS NULL OR "winnerEntryId" IN ("aEntryId","bEntryId"))
);
CREATE FUNCTION protect_tournament_result() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.state='completed' AND (NEW.state<>OLD.state OR NEW."winnerEntryId" IS DISTINCT FROM OLD."winnerEntryId") THEN
  RAISE EXCEPTION 'Completed tournament result is immutable';
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER immutable_tournament_result BEFORE UPDATE ON tournament_match FOR EACH ROW EXECUTE FUNCTION protect_tournament_result();
CREATE TABLE tournament_attempt (
 id TEXT PRIMARY KEY, "matchId" TEXT NOT NULL REFERENCES tournament_match(id) ON DELETE CASCADE,
 number INTEGER NOT NULL CHECK(number BETWEEN 1 AND 3), "duelId" TEXT UNIQUE REFERENCES duel(id) ON DELETE SET NULL,
 "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(), UNIQUE("matchId",number)
);
CREATE TABLE tournament_audit (
 id SERIAL PRIMARY KEY, "tournamentId" TEXT NOT NULL REFERENCES tournament(id) ON DELETE CASCADE,
 action TEXT NOT NULL, note TEXT, "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp()
);
