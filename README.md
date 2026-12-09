<div align="center">

![Interview Arena — practice, compete, improve](docs/readme/hero.gif)

# Interview Arena

**Turn coding interview practice into a competition.**

Solve on your own, challenge a friend, or climb the ranked ladder—then use your results to decide what to practice next.

![Next.js](https://img.shields.io/badge/Next.js-111827?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Python](https://img.shields.io/badge/Python_Judge-3776AB?style=flat-square&logo=python&logoColor=white)

[How it works](#how-it-works) · [Run locally](#run-locally) · [Architecture](#architecture)

</div>

## The app

Interview Arena is a full-stack coding practice platform with a browser-based Monaco editor, automated Python judging, and real-time competition. It includes **18 original problems** across Easy, Medium, and Hard difficulty, account-based progress, and a coach that recommends practice from your submission history.

| Mode | What you do |
| --- | --- |
| **Practice** | Choose a problem, read examples and hints, write Python, and review judge feedback. |
| **Private duel** | Create a room, share its invite code, and solve the same problem against a friend. |
| **Ranked duel** | Join a difficulty-specific queue, match with another player, and compete for rating changes. |
| **Tournament** | Register, check in, and advance through an eight-player, three-round elimination bracket. |
| **Coach & profile** | Review solved problems, topic acceptance rates, match history, ratings, and suggested next problems. |

## How it works

1. **Create an account.** Choose a display name and unique handle, then sign in with email and password.
2. **Pick how to practice.** Open a solo problem, invite a friend, join ranked matchmaking, or enter an organizer-created tournament.
3. **Write your solution.** Use the Python editor alongside the problem statement, constraints, examples, and hints.
4. **Run, then submit.** **Run** checks public samples. **Submit** also checks hidden cases. Jobs move through queued, running, and completed states; the results panel shows the verdict and public-sample feedback.
5. **Review and continue.** Accepted submissions update progress. Ranked results update ratings and the leaderboard; the coach uses finalized submissions to recommend what to try or revisit.

In duels, both players receive the same problem and a server-controlled deadline. Results use accepted submissions' server receipt times and account for pending judging, rather than relying on which browser displays a result first. Private duels and tournaments do not change ranked ratings.

The coach is **rule-based**, using attempts, accepted submissions, and topic coverage; it does not require an LLM API key.

## Architecture

```mermaid
flowchart TD
    UI[Next.js / React UI + Monaco] --> API[TypeScript API + Better Auth]
    API --> DB[(PostgreSQL / Prisma)]
    UI <-->|Socket.IO| RT[Realtime service]
    RT --> DB
    DB --> Q[Submission queue]
    Q --> W[Judge worker]
    W --> S[Python in gVisor / WSL2]
    W -->|Verdicts and progress| DB
```

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS, and Motion.
- **Accounts and data:** Better Auth sessions, Zod validation, Prisma, and PostgreSQL.
- **Competition:** Socket.IO updates, rating-based matchmaking, Elo-style ratings, and transactional match and bracket state.
- **Judging:** A PostgreSQL-backed queue with idempotent submissions, renewable job leases, retries, and a separate Python sandbox. The gVisor configuration disables network access and uses a read-only root filesystem and resource limits.

## Run locally

### 1. Prepare the environment

Install a recent Node.js version that supports `process.loadEnvFile` (**22.12+ recommended**) and npm. Create a PostgreSQL development database and a dedicated database role with migration permissions.

```bash
git clone https://github.com/mcampo0215/interview_arena.git
cd interview_arena
```

Copy `.env.example` to `.env.local`:

```powershell
# Windows PowerShell
Copy-Item .env.example .env.local
```

```bash
# macOS / Linux
cp .env.example .env.local
```

Set the connection string and authentication settings:

```dotenv
DATABASE_URL="postgresql://YOUR_USER:YOUR_PASSWORD@localhost:5432/interview_arena_dev"
BETTER_AUTH_SECRET="YOUR_RANDOM_SECRET_AT_LEAST_32_CHARACTERS"
BETTER_AUTH_URL="http://localhost:3000"
SOURCE_RETENTION_DAYS=90
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Keep `.env.local` private. `TEST_DATABASE_URL` in the template is not needed to use the app. If PostgreSQL runs inside Windows WSL2, set `WSL_DISTRO` to its distribution name when it differs from `Ubuntu`.

### 2. Install and start the web app

```bash
npm ci
npm run db:migrate
npm run db:seed
npm run dev
```

Open **http://localhost:3000**, matching `BETTER_AUTH_URL`. The seed loads the problem catalog and judge suites; it does not create opponents or scheduled tournaments.

### 3. Enable judging and live competition

The web app and database let you create an account and browse problems. **Running submissions and playing live matches also require the judge infrastructure.** The current execution bridge targets **Windows with a dedicated WSL2 distribution named `InterviewArenaJudge`**, a provisioned Python runtime image, and gVisor (`runsc`). A fresh `npm install` does not create that sandbox.

The repository includes [WSL prerequisite setup](scripts/setup-judge-wsl.mjs), [sandbox installation](scripts/install-judge-broker.mjs), [worker database-role configuration](scripts/configure-judge-db.mjs), and [runtime verification](services/judge/verify.mjs) tools. These modify local system services or database roles and require their explicit setup flags. Runtime-image provisioning is separate; review these tools before setting up a new judge host.

Once the sandbox is provisioned, its verification succeeds, and a dedicated `JUDGE_DATABASE_URL` is configured, start the web app and activate the verified local judge:

```bash
npm run judge:verify
node scripts/activate-judge.mjs --approved-local-activation
```

Then keep these running in separate terminals alongside `npm run dev`:

```bash
# Judge worker
npm run judge:worker
```

```bash
# Live matchmaking, duels, and tournament updates
npm run duel:server
```

The web app uses port **3000** and the realtime service uses **3001**, both bound to loopback. Competition requires healthy judge and realtime services; unavailable services are reported instead of simulated results. A second signed-in player is needed for an actual duel. Tournament events are scheduled through the [local organizer command](services/tournaments/admin.ts), then players register and check in through the app.

## Current scope

Interview Arena is an **in-development, local-first project**. Submitted solutions currently support **Python only**. Live tournaments require eight checked-in players. Email verification and password-reset delivery are not configured, and some signed-out screens show labeled demo previews. The local sandbox setup is not a production hosting guide.
