# InterviewArena — competition-first interview practice

A competition-first software engineering interview practice platform. The frontend prototype is complete, and the backend is being built in phases.

- **Real today:** email/password accounts (Better Auth), sessions, and a saved profile: display name, avatar color, and rating visibility. Every account starts at a 1200 rating. The 18-problem catalog is served from PostgreSQL, with structured sample tests, hidden judge suites (server-only), and per-user progress tracking.
- **Local Python judge:** authenticated Run/Submit, a durable PostgreSQL queue, a separate restricted worker, and a fixed-policy gVisor broker in a dedicated WSL2 distribution. Execution is disabled until the installed runtime passes security/calibration checks and is explicitly activated.
- **Still simulated:** players, matches, rankings, tournaments, and coaching.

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

Backend: Better Auth 1.7 (email/password, database sessions, database-backed rate limits) · Prisma 7 with the `pg` driver adapter · PostgreSQL 18 · Zod 4 · Vitest 4.

## Screens

| Route | What works |
| --- | --- |
| `/` | Kinetic hero (orbit radar, floating cards, simulated ticker with pause control), previews linking to each area |
| `/practice` | 18 original problems from the database; search, topic, and difficulty filters and sorting; empty state. Signed in: your progress and a status filter. Signed out: a sign-in prompt |
| `/practice/[slug]` | Problem statement, your status, real hidden-test count, Monaco Python editor, undoable reset, in-memory drafts across navigation, real Run/Submit console (requires the local judge worker) |
| `/duel` | `idle → searching → intro → active → results` state machine; matchmaking overlay, versus intro, timer, scripted opponent, event feed, pause / timeout / forfeit / reset, simulated results |
| `/tournaments` | Local registration and waitlist, animated 8-player bracket with step-through and replay |
| `/rankings` | Demo leaderboard with podium, search, tier filter, sorting |
| `/coach` | Illustrative skill profile with filter, drill recommendations, sample post-match feedback |
| `/profile` | Signed in: saved name, avatar color, and rating visibility with your real handle and rating. Signed out: demo card with local-only personalization. Chart, history, achievements, and topics are demo data |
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
| `POST /api/v1/submissions` | Signed in and same-origin. Strict `{slug,language:"python",code,mode:"run"\|"submit",idempotencyKey}`; source ≤32 KiB UTF-8, streamed body ≤64 KiB. New requests return 202; identical retries return the same ID; changed payload under a reused key returns 409. Quotas return 429 with Retry-After; unavailable/unverified judge returns 503 without queueing |
| `GET /api/v1/submissions/:id` | Owner only; unknown or other users' IDs return 404. Returns queued/running/done, verdict, and bounded public-sample output. No source, hidden-case outputs, failing ordinal, pass counts, or timing |
| `GET /api/v1/me/progress` | The caller's per-problem status (`attempted`/`solved`), attempts, and solve time. Problems without an entry are not started. Only finalized Submit verdicts update progress; Run and infrastructure failures never count |

User identity always comes from the session cookie, never from the request body. Handles are permanent; attempts to change one through the auth API are rejected.

## Project structure

```text
judge/            Python reference solutions, generators, comparators, and generated suites (never imported by src/)
prisma/           schema.prisma, migrations, and the problem seed
services/judge/   separate worker, fixed-policy broker, isolated entry point, security/calibration checks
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
- **Opponents:** duel opponents follow a deterministic script; results depend only on submission timing and are labeled simulated. Duels still read problems from the authored content module.
- **Players, rankings, tournaments, coach, and profile history:** fictional data. Tournament registration, signed-out personalization, and editor drafts live in React state or Monaco's in-memory models and reset on reload.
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
| `data/competition.ts` | Tournaments API (registration, bracket generation, results) and rankings API (pagination; add timeframe tabs once real data exists) |
| `data/profile.ts` | Match history and achievements (account and profile persistence are done) |
| `SKILLS` and `SAMPLE_FEEDBACK` | Analytics and AI coach service grounded in judged results. Complexity feedback needs a specified judging method, not an LLM guess |

## QA status

- The Phase 3 checks cover lint, TypeScript, 124 deterministic tests, two opt-in real sandbox/worker integration tests, all 18 deterministic suites, and the production build/hidden-test leak scan. Sandbox verification exercises all 561 cases plus adversarial fixtures. Every page still prerenders, and the API routes are dynamic.
- Frontend sweep (Phase 5) of 8 screens × 5 widths (360, 390, 768, 1024, 1440) × 2 themes on the production build: no console or hydration errors, no horizontal overflow, one `h1` per page, no unnamed controls, all 25 internal links resolve. Re-run with the account pages included: no overflow or page errors at 360–1440 px in both themes.
- Computed WCAG AA text contrast passes on every screen and duel state in both themes (the spec's secondary gray was darkened slightly from `#70746C` to `#666A62` to reach 4.5:1).
- Keyboard: skip link first, visible focus on every stop, focus-trapped matchmaking dialog with Escape, Escape-closable mobile and account menus.
- Motion honors `prefers-reduced-motion`; homepage loops pause when offscreen or via the "Pause animations" control; duel timers pause when the route is hidden.

## Known limitations

- The refreshed `npm audit` reports 2 low-severity affected packages (`dompurify` and `monaco-editor`), with five underlying DOMPurify advisory entries. No automatic fixes or dependency upgrades were applied; review remediation separately.
- `npm audit` reports 3 high-severity ReDoS advisories in `effect`, pulled in by the `prisma` CLI's config loader. The CLI runs only at development and build time and is not part of the app's runtime. Accepted for local development; recheck before any deployment.
- Rate limits key on `x-forwarded-for`. That is only trustworthy behind a proxy that sets it, so it must be configured before deployment. The general limit (100 requests/minute per IP) also covers the session check that runs on every full page load. Rapid automated browsing can hit it; the UI then shows the signed-out state.
- An unknown `/practice/<slug>` renders the 404 page but returns HTTP 200, a side effect of streaming the workspace inside Suspense under Cache Components.
- Browsers log "preloaded but not used" warnings for the three `next/font` files; fonts load correctly.
- Mobile layouts were verified by automated measurement; a pass on a physical phone is still recommended.
