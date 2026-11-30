# InterviewArena — competition-first interview practice

A competition-first software engineering interview practice platform. Local services power practice, competition and evidence-based coaching. Public deployment remains subject to the review gates below.

- **Real today:** email/password accounts (Better Auth), sessions, and a saved profile: display name, avatar color, and rating visibility. New accounts start at 0 rating in Bronze 1; existing numeric ratings and history are retained. The 18-problem catalog is served from PostgreSQL, with structured sample tests, hidden judge suites (server-only), and per-user progress tracking.
- **Local Python judge:** authenticated Run/Submit, a durable PostgreSQL queue, a separate restricted worker, and a fixed-policy gVisor broker in a dedicated WSL2 distribution. Execution is disabled until the installed runtime passes security/calibration checks and is explicitly activated.
- **Private friend duels:** real authenticated rooms, synchronized server time, isolated Python judging, reconnects, forfeits, and saved unranked results. Requires the separate local duel service.
- **Ranked competition:** real difficulty/rating matchmaking, atomic Elo settlement, public paginated rankings, and private match/rating history plus earned achievements.
- **Tournaments:** real eight-player scheduled events, registration/waitlist/check-in, ready rounds, judged matches, persisted bracket and champion. Tournament matches are unranked.
- **Evidence-based coach:** private topic results, recent judged verdicts and deterministic practice suggestions; real public catalog/tournament home previews.
- **Still simulated:** labelled bot opponents, decorative orbit players and signed-out demo profile data.

The product and backend specifications are kept as local, untracked documents.

## Running locally

Windows PowerShell blocks `npm.ps1` under the Restricted policy, so use `npm.cmd`.

### One-time setup

1. **PostgreSQL in WSL2** (Ubuntu). Install `postgresql`, then create a dedicated role and two databases: one for development and one for tests. The test database name must contain `test`.
2. **Environment.** Copy `.env.example` to `.env.local` and fill in `DATABASE_URL`, `TEST_DATABASE_URL`, and `BETTER_AUTH_SECRET`. The example file shows how to generate the secret. Never commit `.env.local`.
3. **Install, migrate, and seed:**

```powershell
npm.cmd install            # also runs `prisma generate`
npm.cmd run db:migrate     # applies prisma/migrations to the dev database
npm.cmd run db:seed        # loads the 18 problems and their judge suites (safe to re-run)
```

Python 3 is only needed to rebuild judge suites (`npm.cmd run judge:build`); the generated suites are committed.

### Everyday commands

```powershell
npm.cmd run dev        # http://localhost:3000 with live reload
npm.cmd test           # Vitest: unit + integration tests against the test database
npm.cmd run lint
npm.cmd run build      # production build, then a scan that fails if hidden tests leaked into the output
npm.cmd run start      # serve the production build
npm.cmd run db:studio  # browse the dev database
npm.cmd run judge:check  # verify committed suites match a fresh deterministic build
```

- `predev` and `pretest` run [scripts/ensure-db.mjs](./scripts/ensure-db.mjs). WSL shuts the distro down when nothing is attached, which also stops PostgreSQL. The script checks the database port and, if it is closed, starts a hidden WSL keep-alive and waits for PostgreSQL. Set `WSL_DISTRO` if your distro is not `Ubuntu`.
- `predev` and `prebuild` also run [scripts/copy-monaco.mjs](./scripts/copy-monaco.mjs). It copies the installed `monaco-editor` browser build into `public/monaco/` (gitignored), so the editor is self-hosted rather than loaded from a CDN.
- Tests switch `DATABASE_URL` to `TEST_DATABASE_URL`, apply migrations with `prisma migrate deploy`, seed the catalog, and truncate user tables between tests. They never touch the dev database.
- `prebuild` also checks the database, because the practice pages are prerendered from the seeded catalog. The catalog is cached for an hour (`"use cache"`, tag `problems`); restart the server after reseeding.


## Local Python judging

The judge runs separately from Next.js. Windows orchestrates jobs using a dedicated PostgreSQL role; an unprivileged client calls a root-owned, fixed-protocol Unix socket broker in `InterviewArenaJudge`. Each case gets a fresh gVisor sandbox with no network, a read-only Python 3.14 runtime, no Windows/repository/credential mounts, and CPU, memory, process, scratch, file, and output limits. Expected answers and comparators stay outside submitted Python.

System setup is explicit and owner-approved. Review `scripts/setup-judge-wsl.mjs`, `services/judge/setup/runtime-smoke.py`, `scripts/install-judge-broker.mjs`, and `scripts/configure-judge-db.mjs` before provisioning. Never substitute an unrestricted Python process if setup fails.

After setup and migrations/seed:

```powershell
npm.cmd run judge:verify       # adversarial cases + all 561 sample/hidden cases through gVisor
# Only after explicit approval of LOCAL activation:
node scripts/activate-judge.mjs --approved-local-activation
npm.cmd run judge:worker       # keep running in its own terminal
# In another terminal:
npm.cmd run dev                # http://localhost:3000; binds only to 127.0.0.1
```

- The worker requires `JUDGE_DATABASE_URL`, a separate least-privilege role. It cannot read auth/session tables, change suite snapshots, or enable the judge. Credentials live only in ignored `.env.local`.
- The verification proof is local and ignored (`.judge/verification.json`). Runtime, comparator, suite, or verification changes invalidate activation. The broker rejects mismatched runtime requests before executing source.
- New requests require an activated runtime and a worker heartbeat within 20 seconds. Missing infrastructure fails closed with 503. Default `dev` and `start` bind to loopback on port 3000; do not expose the judge publicly without another security/deployment review.
- Run executes samples only. Submit executes samples and hidden cases. Only completed user Submit verdicts increment attempts; an accepted Submit solves the problem. Finalization and progress commit together once, even after worker retries.
- Source is retained for `SOURCE_RETENTION_DAYS` (90 by default). While running, the worker purges expired source and sample diagnostic content at startup and each minute. Restart it after downtime so overdue cleanup runs.
- New jobs are capped at 10/minute and 100/hour per account, 3 outstanding per account, and 100 outstanding globally. Only one worker holds the database execution slot; the private broker executes one case at a time.
- Application PostgreSQL connections use UTC and judge timestamps use `timestamptz`. Initial queue readiness and accepted receipt time use the database clock to avoid Windows/WSL clock skew.
- `npm.cmd test` runs deterministic API/queue tests. To also run actual gVisor/worker tests with two authenticated sessions:
  ```powershell
  $env:JUDGE_REAL_TESTS = "1"
  npm.cmd test
  Remove-Item Env:JUDGE_REAL_TESTS
  ```
  These tests use only the test database. `scripts/judge-browser-qa.mjs` separately uses two real Edge browser contexts against the running local app and deletes only its uniquely named QA accounts.

## Local private friend duels

Phase 4 is local and unranked. Install dependencies, apply migrations (`npm.cmd run db:deploy`), then keep these processes in separate terminals:

```powershell
npm.cmd run dev           # http://localhost:3000; use start instead only after a build
npm.cmd run judge:worker  # existing verified gVisor judge
npm.cmd run duel:server   # authenticated Socket.IO at 127.0.0.1:3001
```

Open `/duel`, sign in, choose a difficulty, and create a private room. Copy its invite code and paste it into Play a friend in a second browser profile or private window with another account. These loopback addresses work on this computer only. Do not run dev and start together on port 3000.

- Invites display and copy a 32-character code containing 128 random bits, expire after ten minutes, and admit exactly one guest. A player has at most one open private room. Create requests use account-scoped idempotency keys. Creation is limited to 10 requests/hour/account; joins, including failed guesses, to 20/minute/account.
- The join input has no character cap and never truncates pasted text. Old full invite links also work: the client extracts and validates the code without fetching the pasted URL. Invalid text shows a clear error; only a validated 32-character hexadecimal code reaches the existing rate-limited API. Copy confirmation is visible, and the read-only code selects on focus for manual copying.
- The server pins a public problem snapshot, immutable private suite, runtime, and policy. The problem stays hidden until the synchronized four-second countdown ends. Easy/Medium/Hard last 10/15/20 minutes.
- Run checks samples and cannot win. Submit may be retried after wrong answers, subject to the existing judge quotas. Code must arrive within the match window, using the PostgreSQL clock. Earliest received accepted final Submit wins, after earlier pending finals resolve. Exact millisecond receipt ties across players draw.
- At deadline, on-time pending finals receive up to five minutes to finish. No accepted final means a draw. A relevant terminal judge error, exhausted infrastructure grace, or realtime outage voids the match; ratings never change for private rooms.
- Disconnection gives 60 seconds while the clock continues. Pending final verdicts resolve before a disconnect loss. Both players absent past grace cancels the match. Leaving during countdown cancels; an explicit active-match forfeit awards the opponent the win.
- PostgreSQL persists states, participants, a monotonic event sequence, and one terminal result. Snapshots contain current authority plus the most recent 50 coarse events; reconnect fetches a complete snapshot rather than assuming event delivery. Keep a result URL to revisit it; signed-in profile history now includes real private and ranked results.
- Socket handshakes require the app Origin and a session cookie. Sessions and membership are checked again on subscriptions and before emissions. Up to four sockets/account, 512 total connections, 30 packets/10 seconds/socket, 4 KiB inbound packets, and bounded handshake rates. No bearer credentials in URLs, editor tracking, opponent code, detailed failures, hidden outputs, or private email.
- One realtime service holds a PostgreSQL advisory execution slot. It advances rooms even without clients. Missing health rejects new rooms; stale health voids live rooms before recovery. HTTP polling recovers snapshots if sockets disconnect, but does not count as presence.
- The service uses the application database credentials for shared auth and duel transactions. The judge worker retains its separate restricted role and receives no new table privileges. No Redis, cloud service, firewall change, or LAN binding was added.

`node scripts/duel-browser-qa.mjs` runs two actual Edge contexts against the running local app/judge/duel service, submits authored correct Python through gVisor, checks both outcomes, and deletes only its uniquely named QA accounts. Proof and screenshots stay ignored under `.judge/`.

Socket.IO is pinned to 4.8.4 (server and client). Its [middleware](https://socket.io/docs/v4/middlewares/) authenticates connections; explicit [allowRequest origin checks](https://socket.io/docs/v4/handling-cors/) also cover WebSockets.

## Local ranked competition (Phase 5)

Use the same app, judge worker, and duel service terminals shown above. Apply `npm.cmd run db:deploy` before starting after an upgrade. No new dependencies, Redis, system setup, or public exposure were added in this phase.

- Sign in at `/duel`, choose difficulty, and select **Find ranked opponent**. A second account in the same queue is needed; there is no fake-player fallback. The separate demo-bot button remains available.
- One waiting ticket or active duel per account, shared with private-room admission. Tickets use UUID idempotency keys. Cancelling a stale ticket cannot cancel a newer search; a match that already formed must use the duel's explicit forfeit.
- The queue is PostgreSQL-backed and serialized with room admission. Matching starts with the oldest eligible ticket and requires the same difficulty and a rating difference within 200, widening by 50 every 15 seconds to 600. At most 100 accounts wait.
- Sessions must be valid. Heartbeat runs every five seconds; 20 seconds without refresh expires the search, as does ten minutes total wait. Session revocation removes its ticket. Queue entry requests are capped at 10/minute/account; heartbeat requests at 30/minute/account.
- Authenticated `watch_queue(ticketId)` sockets receive owner-only `queue_snapshot` updates. Successful pairing notifies both users immediately, then uses the existing four-second synchronized countdown and pinned judge policy.
- Ranked wins use Elo K=32 with new accounts starting at 0. The winner receives the rounded expected-score award (minimum one); the loser loses up to that amount, stopping at zero. Two fresh zero-rated opponents produce +16/0. Points are not conserved at the floor. Draws have zero rating change; ranked draws reset streaks. Active/countdown ranked forfeits count as losses. Private/bot/tournament/voided matches never change ratings.
- Terminal result, both rating-ledger rows, profile ratings, ranked statistics and seat release commit together. Unique duel/player keys and row locks prevent duplicate settlement. Direct ledger updates/deletes are rejected; parent-record cascades support account/QA cleanup.
- `/rankings` contains only accounts with an actual completed ranked match and public rating enabled. Search, tier and all four sort orders run on the server. Rating/handle ties are deterministic; opaque keyset cursors bind the active filters. Global public rating rank stays visible under sorting/filtering. Standings are live, so scores may change between pages.
- Signed-in `/profile` uses owner-only, paginated match and rating history. Private matches appear without a rating change; cancelled matches are labelled. Empty rating history displays the real current rating rather than a fabricated chart.
- Six achievements use verified evidence: first accepted solution, first completed duel, first ranked win, three consecutive ranked wins, Gold, and Platinum. Grants persist once; `earnedAt` records first server verification, including older evidence checked on a profile read. No editor surveillance or guessed skill scores.

Run `node scripts/ranked-browser-qa.mjs` with the three services running for two actual Edge sessions, real Python acceptance, +16/0 settlement for new zero-rated opponents, history/standings reconciliation, rating privacy, Activity draft/reconnect, and five-width/two-theme checks. Proof remains ignored at `.judge/ranked-browser-qa.json`. The script only creates/deletes its own `qa_p5_` accounts.

Public deployment and collusion/anti-cheat/load/backup/privacy-deletion policy reviews remain separate work. Email verification/reset are still off; no public matchmaking hosting was enabled.



### Rating ladder and starting points

New accounts start at **0, Bronze 1**. Existing accounts keep their stored numeric ratings and immutable history; their displayed tier uses the new ladder. Each family has divisions 1, 2 and 3, with division 3 highest.

| Family | Division 1 starts | Division 2 starts | Division 3 starts |
| --- | ---: | ---: | ---: |
| Bronze | 0 | 100 | 200 |
| Silver | 300 | 400 | 500 |
| Gold | 600 | 700 | 800 |
| Platinum | 900 | 1000 | 1100 |
| Sapphire | 1200 | 1300 | 1400 |
| Obsidian | 1500 | 1600 | 1700 |
| Zenith | 1800 | 1900 | 2000 |

Every division spans 100 points except Zenith 3, which has no upper limit. Profile progress, emblems, demo-player labels, leaderboard filter validation/SQL and achievement thresholds use the same ladder. Gold/Platinum achievements begin at 600/900 from actual ranked evidence; existing grants persist.

Ranked wins use the K=32 expected-score formula, rounded to an integer, with a minimum win award of one point. The winner receives the full award; the loser loses that amount up to their current rating, stopping at zero. Two zero-rated opponents therefore finish at 16 and 0 after an equal-rating win. At the floor, points awarded and removed can differ; this is an intentional approved progression rule. Draws are unchanged, private/tournament games stay unranked, and settlement remains atomic and exactly once.

## Local tournaments (Phase 6)

Use the same app, judge worker, and duel service. Apply `npm.cmd run db:deploy` before starting after an upgrade. Tournaments are unranked: every result leaves Elo unchanged.

An organizer schedules events through a local maintenance command using application database access. There is no browser admin role or public event-creation endpoint. To schedule a real event fifteen minutes ahead:

```powershell
$tournamentStart = (Get-Date).ToUniversalTime().AddMinutes(15).ToString("o")
node scripts/tournament-admin.mjs create --approved-local-admin --name "Local eight" --difficulty Easy --starts-at "$tournamentStart"
```

Keep the returned event UUID. The same command supports `reschedule --id UUID --starts-at ISO`, `retry --id UUID`, and `cancel --id UUID --reason "Organizer cancellation"`; each requires `--approved-local-admin`. Create accepts an optional `--id UUID` for idempotency. Schedules must be 30 seconds to 90 days ahead; at most 20 events may be open. Rescheduling is limited to registration before anyone checks in. Cancellation and retry are audited; private operator notes are never returned to viewers.

- At `/tournaments`, signed-in players register for eight seats, then a FIFO waitlist of up to sixteen. Withdrawal before start promotes the next waiting player; rejoining loses priority. Registration and check-in persist across reloads.
- Check-in opens ten minutes before start. Both registered and waiting players can check in. Check-in reserves the account: leave any ranked queue or active duel first; private/ranked admission and another tournament check-in are blocked until release.
- At start, checked-in registered players take priority, followed by checked-in waiters. Exactly eight real attendees are required; otherwise the event cancels. An unavailable service gets up to sixty seconds at start before cancellation. No fake entrants or seeded demo events are inserted.
- Entrants are seeded by internal rating descending, then registration time and ID. Quarterfinals are 1v8, 4v5, 3v6, 2v7. The public bracket shows handles and seeds, including users who hide rating numbers; numeric ratings stay private.
- Each round has a sixty-second ready window. Both players confirm readiness and enter an actual pinned Python duel with the existing countdown, deadlines, receipt ordering and judge policy. A single ready player advances on a documented no-show; neither ready pauses the bracket.
- Only recorded winners advance, once. Draws, service failures and scheduler interruptions pause the bracket rather than fabricate winners. Existing match clocks continue during a bracket pause. Organizer retry resets readiness and creates a new attempt; each slot permits three launched attempts. A pause expires after thirty minutes and cancels the event.
- Real duel forfeits can decide a match. Completed bracket winners are immutable; a completed champion cannot be revoked by cancellation. Eliminated players and all terminal-event reservations are released.
- PostgreSQL persists entries, exclusive reservations, seven bracket slots, duel-attempt history, champion and organizer audit. Admission, tournament and duel locks use a consistent order. The restricted judge worker has no new privileges.
- Tournament mutations require a session, exact Origin and strict empty JSON, with thirty actions/minute/account. Public snapshots expose only seeded handles and coarse bracket state; current duel IDs are visible only to their participants. Responses are no-store, with sequence and server time.
- Authenticated `watch_tournament(UUID)` sockets receive personalized `tournament_snapshot` updates with session rechecks. HTTP polling and complete snapshots recover missed events. No opponent code, credentials, private notes or hidden-test diagnostics are broadcast.

`node scripts/tournament-browser-qa.mjs` uses nine actual Edge contexts, independently authenticated accounts, real scheduled check-in/start, waitlist promotion, seven accepted Python submissions through gVisor, saved champion, privacy/no-Elo checks and five widths in both themes. Signup uses explicitly controlled IP fixtures. The script deletes only its uniquely named QA event/accounts; proof and screenshots remain ignored under `.judge/`.


## Evidence-based coach and local operations (Phase 7)

Signed-in `/coach` and profile topic panels use only the caller's stored judged submissions. There is no LLM, code upload to an AI provider, inferred Big-O, or mastery score.

- Metrics cover all-time final Submit verdicts for currently active catalog problems, including practice/private/ranked/tournament submissions. Run, queued/running work and infrastructure errors are excluded. Repeated Submits count individually. Solved problems count distinct problems with at least one accepted Submit.
- Acceptance percentage is rounded `100 * accepted Submits / judged Submits`; unattempted topics show no rate. Recency uses final judgement time. All metrics and the five latest public verdicts come from one repeatable-read snapshot.
- Focus areas have acceptance below 60% or an attempted problem still unsolved. Consistent results require at least five Submits and 70% acceptance. These filters describe recorded results and cannot establish skill from small samples.
- Drills prioritize attempted unsolved problems, then topics with lower solved coverage, with stable catalog-order ties and one drill per topic. After every problem is solved, recommendations review least-recently practiced problems. Each recommendation explains its rule.
- `GET /api/v1/me/skills` requires a session, rejects all query parameters, is no-store and is capped at sixty requests/minute/account. It returns counts, public problem links, verdicts and timestamps; never source, sample output, hidden details, opponent activity or credentials. Signed-out/loading/error/empty states do not substitute fictional metrics.
- `GET /api/v1/home` returns public catalog counts, a featured active problem and up to four actual upcoming/live/paused tournament schedules. It selects no account, progress or private-match records. Responses cache publicly for fifteen seconds, with thirty-second stale revalidation. Home ticker and cards use those records. The orbit illustration remains explicitly labelled demo players.

For a read-only local operator snapshot:

```powershell
node scripts/ops-status.mjs
```

This command uses existing local application DB access. It reports database reachability, judge activation/heartbeat age, realtime heartbeat age, queue depth/oldest wait, expired leases, terminal infrastructure errors over 24 hours, overdue source cleanup, waiting tickets, active duels and paused events. It prints aggregates, never account/submission IDs or credentials. There is no public metrics endpoint. Heartbeat health is a coarse observation, not proof of sandbox verification or an availability guarantee.

Investigate stale heartbeats before accepting matches; restore the existing service rather than run unrestricted Python. Expired leases recover only after the worker confirms broker cleanup. Sustained queue wait, repeated infrastructure errors or paused tournaments require operator review. Overdue sources require the verified worker to catch up; do not erase metadata or rewrite match/rating records to clear alerts.

### Retention and privacy review

- Source expires after `SOURCE_RETENTION_DAYS` (default ninety). Changing that setting affects new submissions; existing expiry timestamps are retained. The running worker deletes expired source and scrubs sample diagnostics at startup and each minute; downtime delays physical deletion.
- The owner-only result API independently suppresses sample actual/stdout/stderr/diagnostic text after the stored expiry, or when its source has been removed, even while cleanup is offline. It uses the DB clock and does not select expired text. Coarse verdict/ordinal and progress remain.
- Topic metrics retain counts and public verdicts from submission metadata after source cleanup. Auth records, profiles, submission metadata, duels/events, ratings, achievements and tournament audit/history currently have no automatic age-based deletion. Memory-only drafts are not synced; theme preference stays on the device. No code is sent to an LLM.
- Before public launch, publish retention periods for each metadata category and backup copies, choose an account deletion/export policy, and add verified owner-facing workflows. Current owner APIs allow viewing paginated history but are not a complete data export. No self-service account deletion/export UI is claimed.
- Proposed operator-assisted export: verify the requester through a fresh authenticated recovery process, collect only their account/settings, submissions, progress, owned history and ledger through owner-scoped queries, redact other players' private data, encrypt the delivery, and expire the artifact. Never include password hashes, auth/session tokens, hidden suites or other users' source.
- Proposed deletion: verify identity and active-match obligations, revoke sessions, remove source/diagnostics and user-owned records transactionally, and anonymize retained competition/audit identifiers consistently with the published policy. Review creator/winner/event actor references and immutable competition constraints before implementation; a bare user-row deletion is not a complete erasure workflow. Record backup expiry/tombstones without retaining the erased personal data. This policy and implementation remain launch gates, not executed maintenance actions.

### Regression and deployment checklist

Run `npm.cmd run lint`, `npx.cmd tsc --noEmit`, `npm.cmd test`, `npm.cmd run judge:check`, and `npm.cmd run build`. Do not run TypeScript concurrently with a command's Prisma regeneration. Set `JUDGE_REAL_TESTS=1` for actual sandbox/worker integration.

With the three local services running, `node scripts/platform-browser-qa.mjs` verifies actual wrong/accepted Python, coach reconciliation, independent sessions, private data boundaries, honest signed-out state, all eight screens at five widths in both themes, Activity drafts, keyboard menu focus and reduced motion. It labels controlled signup/IP fixtures and deletes only its nonce-scoped event/accounts. Existing judge/private/ranked/tournament browser scripts remain available for deeper flows; proofs stay ignored under `.judge/`.

The following are **required before any public deployment**; this phase does not approve or perform them:

- Approve host/provider, monthly budget, domains and isolation topology; keep the judge private and separate from the public application. Configure TLS, secure cookies, trusted proxy IP headers, socket origins and secret rotation.
- Re-run judge adversarial verification and all 561 cases on the deployment kernel/runtime, review image/policy provenance and least-privilege DB grants, and test kill/reap plus outage recovery. No unrestricted fallback.
- Review dependency advisories and approve compatible remediation; do not force major upgrades. Review authentication, email verification/recovery, rate limits, bot/signup abuse, collusion, tournament operator authorization and public privacy boundaries.
- Set measurable load/queue/concurrency budgets; test simultaneous finals, reconnects, cancellations, capacity, transaction rollback and judge outages under deployment load. Set redacted error/latency/heartbeat/queue/retention alerts with an accountable operator and incident procedure.
- Create encrypted, access-controlled DB backups and perform a documented restore rehearsal in isolation. Set backup retention, restore objectives, migration/rollback and disaster-recovery procedures. None have been provisioned or rehearsed here.
- Approve and implement privacy notice, retention, deletion/export and audit access policies. Validate no hidden suites, source, tokens or private diagnostics appear in builds, logs, caches or public APIs.
- Complete human keyboard/screen-reader and physical-phone/two-device testing; review streamed unknown-slug HTTP 200 behavior, font preload warnings and any remaining dependency issues.
- Obtain a final explicit security and deployment approval. Passing the local suite does not establish production readiness.

## Problems and judge suites

- **Public content** (titles, statements, displayed samples, hints, starter code) is authored in [src/data/problems.ts](./src/data/problems.ts).
- **Judge suites** live in [judge/](./judge), outside `src/`, so they can't be bundled. Each problem has a Python module under `judge/problems/` with:
  - an efficient reference solution and an independent brute force;
  - hand-picked edge cases, seeded random cases and large performance cases;
  - the comparator: exact, float tolerance for tree averages, or any valid pair for ticket pairs.
- **Building suites:** `judge:build` validates every case against the stated constraints. It takes expected outputs from the reference solution (run through the same argument codec the judge will use) and cross-checks them against the brute force. It then writes deterministic `judge/suites/<slug>.json`, 26–33 hidden cases per problem.
- **Seeding:** the seed checks that each displayed sample exactly matches its structured counterpart before writing anything.
- **Secrecy:** hidden cases are stored only in the `test_case` table (`isSample = false`). The public queries never select them, and a database constraint forbids display text on hidden rows. An ESLint rule blocks imports of `judge/` from `src/`, and the post-build scan checks the build output for hidden-case fingerprints.
- **The suites are committed**, which is fine while the repository is private. Move them to a private store before the repository is ever made public.

## Stack

Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript (strict) · Tailwind CSS 4 · `motion` · `lucide-react` · `@monaco-editor/react` (loader only; see `CodeEditor.tsx`).

Backend: Socket.IO 4.8.4 (separate local duel service) · Better Auth 1.7 (email/password, database sessions, database-backed rate limits) · Prisma 7 with the `pg` driver adapter · PostgreSQL 18 · Zod 4 · Vitest 4.

## Screens

| Route | What works |
| --- | --- |
| `/` | Kinetic hero with labelled illustrative orbit, real public tournament/catalog ticker, live catalog and schedule cards |
| `/practice` | 18 original problems from the database; search, topic, and difficulty filters and sorting; empty state. Signed in: your progress and a status filter. Signed out: a sign-in prompt |
| `/practice/[slug]` | Problem statement, your status, real hidden-test count, Monaco Python editor, undoable reset, in-memory drafts across navigation, real Run/Submit console (requires the local judge worker) |
| `/duel` | Real ranked matchmaking and private unranked rooms, synchronized clocks, Python editor/judging, coarse live activity, reconnect/forfeit, persisted results and ranked Elo. Demo bot remains labelled |
| `/tournaments` | Real schedule, persistent registration/waitlist/check-in, ready controls, judged unranked matches and saved eight-player bracket/champion |
| `/rankings` | Real ranked standings, global rank, server search/tier/sort, stable cursor pagination, public-rating visibility and an honest empty state |
| `/coach` | Private judged topic counts, acceptance and recency, result filters, transparent drills and five recent final verdicts |
| `/profile` | Signed in: saved settings, real ranked rating chart, paginated real match history/results, and earned achievements. Signed out: clearly labelled demo profile. Topic counts come from actual judged Submits |
| `/sign-up`, `/sign-in` | Account creation (display name, permanent handle, email, password) and sign-in; `?next=` returns to a same-site page |

The header shows an account menu (profile, sign out) or a Sign in link; the mobile menu has the same actions. A light/dark theme switch lives in the header, mobile menu, and footer (choice saved in `localStorage` under `theme`).

## API

All `/api/v1` responses are JSON with an `x-request-id` header. Private responses use `cache-control: no-store`; public problem responses are explicitly cacheable. Errors use `{ "error": { "code", "message", "requestId", "details?" } }`.

| Endpoint | Purpose |
| --- | --- |
| `/api/auth/*` | Better Auth (sign-up, sign-in, sign-out, session). Sign-in is limited to 10 per minute and sign-up to 20 per hour per IP |
| `GET /api/v1/me` | The caller's own profile; `401` without a session |
| `PATCH /api/v1/me` | Update `displayName`, `avatarColor`, or `showRating`. Requires a same-origin `Origin` header (`403` otherwise) and a JSON body of 16 KB or less. Unknown or server-owned fields such as `rating`, `handle`, or `userId` return `422` |
| `GET /api/v1/problems` | Public catalog summaries. Optional `topic`, `difficulty`, `q` (≤ 64 chars), `limit` (1–50, default 50), opaque `cursor`. Unknown or repeated parameters return `422`. Publicly cacheable |
| `GET /api/v1/problems/:slug` | Public statement, displayed samples, starter code, and `hiddenTestCount`. Never includes hidden cases, comparators, or judge settings. `404` for unknown slugs |
| `POST /api/v1/submissions` | Signed in and same-origin. Strict `{slug,language:"python",code,mode:"run"\|"submit",idempotencyKey,duelId?}`; source ≤32 KiB UTF-8, streamed body ≤64 KiB. New requests return 202; identical retries return the same ID; changed payload under a reused key returns 409. Quotas return 429 with Retry-After; unavailable/unverified judge returns 503 without queueing |
| `GET /api/v1/submissions/:id` | Owner only; unknown or other users' IDs return 404. Returns queued/running/done, verdict, and bounded public-sample output. No source, hidden-case outputs, failing ordinal, pass counts, or timing |
| `GET /api/v1/me/progress` | The caller's per-problem status (`attempted`/`solved`), attempts, and solve time. Problems without an entry are not started. Only finalized Submit verdicts update progress; Run and infrastructure failures never count |
| `POST /api/v1/duels/rooms` | Session and same-origin; strict `{difficulty,idempotencyKey}`; returns room ID. 409 for another open room, 429 for quota, 503 for unavailable service/judge |
| `POST /api/v1/duels/rooms/:code/join` | Session, same-origin, empty JSON body; capacity-bounded, idempotent for the joined guest; invalid/expired/full invites return 404 |
| `GET /api/v1/duels/current` | Caller's open room snapshot or null |
| `GET /api/v1/duels/:id` | Participant-only no-store snapshot, server time, sequence and bounded coarse feed; other users get 404 |
| `POST /api/v1/duels/:id/forfeit` | Participant and same-origin; empty JSON body; authoritative, idempotent cancellation/forfeit |
| `POST/GET /api/v1/duels/queue` | Session required. POST strict `{difficulty,idempotencyKey}` joins or replays a ticket; GET returns the caller's waiting ticket or null |
| `POST /api/v1/duels/queue/:id/heartbeat` | Owner session, same origin, empty JSON body; refreshes a waiting ticket or returns its terminal state |
| `DELETE /api/v1/duels/queue/:id` | Owner session and same origin; ticket-bound cancellation; an already matched ticket returns its match |
| `GET /api/v1/rankings` | Real public standings. Strict `q,tier,sort,limit,cursor`; hidden ratings excluded; no-store for viewer-specific isYou |
| `GET /api/v1/me/matches` | Owner-only real private/ranked history, `limit,cursor`; no source, hidden results or opponent rating history |
| `GET /api/v1/me/rating-history` | Owner-only immutable ranked ledger projection, `limit,cursor` |
| `GET /api/v1/me/achievements` | Owner-only server-verified achievements and grant timestamps |
| `GET /api/v1/me/skills` | Owner-only all-time active-catalog judged metrics/drills; no query parameters; 60 refreshes/minute/account |
| `GET /api/v1/home` | Public catalog and actual tournament schedule only; fifteen-second public cache; no query parameters |
| `GET /api/v1/tournaments` | Public schedule; strict `filter,limit,cursor`; no-store viewer registration and counts |
| `GET /api/v1/tournaments/:id/bracket` | Public seeded handles and coherent seven-slot snapshot; caller-only readiness and private duel links |
| `POST/DELETE /api/v1/tournaments/:id/registration` | Session, exact Origin, strict empty JSON; persistent registration/waitlist or pre-start withdrawal |
| `POST /api/v1/tournaments/:id/registration/check-in` | Session and same origin, empty JSON; ten-minute window and exclusive competition reservation |
| `POST /api/v1/tournaments/:id/matches/:matchId/ready` | Pair participant, same origin, empty JSON; server-controlled round readiness |

User identity always comes from the session cookie, never from the request body. Handles are permanent; attempts to change one through the auth API are rejected.

## Project structure

```text
judge/            Python reference solutions, generators, comparators, and generated suites (never imported by src/)
prisma/           schema.prisma, migrations, and the problem seed
services/judge/   separate worker, fixed-policy broker, isolated entry point, security/calibration checks
services/realtime/ authenticated loopback-only Socket.IO service; PostgreSQL remains the source of truth
src/
  app/            routes, layout, global styles and theme tokens, error and 404 pages, API route handlers
  components/     layout (header, footer, theme toggle), ui primitives, motion pieces, editor
  features/       one folder per screen, plus auth (sign-in form, account menu)
  data/           authored problem content (seed source) and typed mock data (duel script, competition, profile)
  generated/      Prisma client (generated, gitignored)
  hooks/ lib/     theme, profile, and progress hooks, auth client, shared Zod validation, rank tiers, navigation
  server/         server-only code: env validation, Prisma client, Better Auth config, API helpers, services
  types/          shared domain types and API transport types
scripts/          copy-monaco.mjs, ensure-db.mjs, check-hidden-leak.mjs
tests/            unit and integration tests (Vitest)
```

## What is simulated

- **Code execution and judging are real when the local verified judge is active.** An inactive or unhealthy judge returns an explicit service error. There is no simulated fallback. The hidden-test counts are the real seeded suite sizes.
- **Private friend duels are real and unranked.** The separate demo bot follows a deterministic script and remains labelled simulated; its editor does not execute code.
- **Home orbit players, demo bots and signed-out profile:** labelled fictional examples. Coach/home/tournaments use real records; signed-in history, rating charts and earned achievements are backed by stored evidence. LLM coaching is not connected.
- **Email:** verification and password reset are not available until an email provider is chosen.

## Backend integration points

| Frontend seam | Replace with |
| --- | --- |
| `data/problems.ts` | Done: problems, public APIs, and per-user progress (hidden suites stored server-side only) |
| `Workspace` and `ResultsConsole` | Done: authenticated submissions, polling, actual verdicts and private progress. Monaco drafts remain in memory; request retries reuse the same idempotency key |
| Monaco in-memory models (`CodeEditor.tsx`) | Optional per-user draft autosave |
| `duelMachine.ts` searching / `MATCH_FOUND` | Matchmaking queue and room service |
| `duelMachine.ts` `TICK` and opponent script | Server-authoritative clock and real-time room events (WebSocket) |
| `getOutcome()` | Outcome from judge verdicts plus timing; server-side Elo rating updates |
| `DuelLobby` demo room code | Invite and private-room API |
| `data/competition.ts` | Done: real tournaments, brackets and rankings APIs; demo fixtures remain separate |
| `data/profile.ts` | Match history and achievements (account and profile persistence are done) |
| `SKILLS` and `SAMPLE_FEEDBACK` | Done: owner-scoped deterministic judged metrics/drills; no speculative complexity or LLM scoring |

## QA status

- Phase 7 passes 189 tests in eleven files, including two actual gVisor/worker tests. Owner-only topic metrics reconcile to stored final Submits; expired sample text is suppressed before cleanup. The platform browser regression verifies two independently authenticated users plus a signed-out context, actual Python results, all eight screens at five widths/two themes, Activity drafts, menu Escape/focus and reduced motion.

- Phase 6 adds 18 tournament integration tests and a personalized socket test: the full suite passes 179 tests in 10 files, including two actual gVisor/worker tests. Lint, TypeScript, eighteen deterministic judge suites and production hidden-test leak scanning pass. Time/no-show/infrastructure integration cases use explicitly controlled fixtures; browser match verdicts execute actual Python.

- The Phase 5 checks cover lint, TypeScript, 158 deterministic/API/socket tests, two opt-in real sandbox/worker integration tests, all 18 deterministic suites, and the production build/hidden-test leak scan. Sandbox verification exercises all 561 cases plus adversarial fixtures. Every page still prerenders, and the API routes are dynamic.
- Frontend sweep (Phase 5) of 8 screens × 5 widths (360, 390, 768, 1024, 1440) × 2 themes on the production build: no console or hydration errors, no horizontal overflow, one `h1` per page, no unnamed controls, all 25 internal links resolve. Re-run with the account pages included: no overflow or page errors at 360–1440 px in both themes.
- Computed WCAG AA text contrast passes on every screen and duel state in both themes (the spec's secondary gray was darkened slightly from `#70746C` to `#666A62` to reach 4.5:1).
- Keyboard: skip link first, visible focus on every stop, focus-trapped matchmaking dialog with Escape, Escape-closable mobile and account menus.
- Motion honors `prefers-reduced-motion`; homepage loops pause when offscreen or via the "Pause animations" control; only demo duel timers pause when the route is hidden. Real match clocks continue.

## Known limitations

- The refreshed `npm audit` reports 2 low-severity affected packages (`dompurify` and `monaco-editor`), with five underlying DOMPurify advisory entries. No automatic fixes or dependency upgrades were applied; review remediation separately.
- `npm audit` reports 3 high-severity ReDoS advisories in `effect`, pulled in by the `prisma` CLI's config loader. The CLI runs only at development and build time and is not part of the app's runtime. Accepted for local development; recheck before any deployment.
- Rate limits key on `x-forwarded-for`. That is only trustworthy behind a proxy that sets it, so it must be configured before deployment. The general limit (100 requests/minute per IP) also covers the session check that runs on every full page load. Rapid automated browsing can hit it; the UI then shows the signed-out state.
- An unknown `/practice/<slug>` renders the 404 page but returns HTTP 200, a side effect of streaming the workspace inside Suspense under Cache Components.
- Browsers log "preloaded but not used" warnings for the three `next/font` files; fonts load correctly.
- Mobile layouts were verified by automated measurement; a pass on a physical phone is still recommended.
