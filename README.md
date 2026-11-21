# InterviewArena ? frontend prototype

A competition-first software engineering interview practice platform. This repository is the **frontend-only V1 prototype**: every screen is interactive, but players, matches, rankings, judging, and coaching are **simulated demo data**. No code is executed, no accounts exist, and nothing is sent to a server.

The full product specification is kept as a local, untracked document.

## Running locally

Windows PowerShell blocks `npm.ps1` under the Restricted policy, so use `npm.cmd`:

```powershell
npm.cmd install        # first time only
npm.cmd run dev        # http://localhost:3000 with live reload
npm.cmd run lint
npm.cmd run build      # production build
npm.cmd run start      # serve the production build
```

`predev` and `prebuild` run [scripts/copy-monaco.mjs](./scripts/copy-monaco.mjs), which copies the installed `monaco-editor` browser build into `public/monaco/` (gitignored) so the editor is self-hosted rather than loaded from a CDN.

## Stack

Next.js 16 (App Router, Cache Components, Turbopack) ? React 19 ? TypeScript (strict) ? Tailwind CSS 4 ? `motion` ? `lucide-react` ? `@monaco-editor/react` (loader only; see `CodeEditor.tsx`).

## Screens

| Route | What works |
| --- | --- |
| `/` | Kinetic hero (orbit radar, floating cards, simulated ticker with pause control), previews linking to each area |
| `/practice` | 18 original problems; search, topic, difficulty, status filters and sorting; empty state |
| `/practice/[slug]` | Problem statement, Monaco Python editor, undoable reset, in-memory drafts across navigation, demo Run/Submit console |
| `/duel` | `idle ? searching ? intro ? active ? results` state machine; matchmaking overlay, versus intro, timer, scripted opponent, event feed, pause / timeout / forfeit / reset, simulated results |
| `/tournaments` | Local registration and waitlist, animated 8-player bracket with step-through and replay |
| `/rankings` | Demo leaderboard with podium, search, tier filter, sorting |
| `/coach` | Illustrative skill profile with filter, drill recommendations, sample post-match feedback |
| `/profile` | Local personalization, rating chart, achievements, filterable match history, top topics |

A light/dark theme switch lives in the header, mobile menu, and footer (choice saved in `localStorage` under `theme`).

## Project structure

```text
src/
  app/            routes, layout, global styles and theme tokens, error and 404 pages
  components/     layout (header, footer, theme toggle), ui primitives, motion pieces, editor
  features/       one folder per screen: home, practice, duel, tournaments, rankings, coach, profile
  data/           typed mock data (problems, duel script, competition, profile)
  hooks/ lib/     theme hook, rank tiers, navigation, class helper
  types/          shared domain types
scripts/          copy-monaco.mjs
```

## What is simulated

- **Code execution and judging:** Run/Submit never execute code. Consoles say "DEMO RESULT ? code not executed". Sample expected outputs were verified against reference solutions.
- **Opponents:** duel opponents follow a deterministic script; results depend only on submission timing and are labeled simulated.
- **Players, rankings, tournaments, profile, coach:** fictional data. Registration, personalization, and drafts live in React state or Monaco's in-memory models and reset on reload.

## Backend integration points

| Frontend seam | Replace with |
| --- | --- |
| `data/problems.ts` | Problems API; per-user status; hidden tests stored server-side only |
| `Workspace.simulate()` and `ResultsConsole` | Submissions API plus a sandboxed judge; stream verdicts (accepted, wrong answer, time limit) via polling or WebSocket |
| Monaco in-memory models (`CodeEditor.tsx`) | Optional per-user draft autosave |
| `duelMachine.ts` searching / `MATCH_FOUND` | Matchmaking queue and room service |
| `duelMachine.ts` `TICK` and opponent script | Server-authoritative clock and real-time room events (WebSocket) |
| `getOutcome()` | Outcome from judge verdicts plus timing; server-side rating updates (e.g. Elo or Glicko) |
| `DuelLobby` demo room code | Invite and private-room API |
| `data/competition.ts` | Tournaments API (registration, bracket generation, results) and rankings API (pagination; add timeframe tabs once real data exists) |
| `data/profile.ts` | Auth, profile and personalization persistence, match history, achievements |
| `SKILLS` and `SAMPLE_FEEDBACK` | Analytics and AI coach service grounded in judged results. Complexity feedback needs a specified judging method, not an LLM guess |

## QA status (Phase 5)

- `npm.cmd run lint` and `npm.cmd run build` pass; all routes prerender.
- Automated sweep of 8 screens ? 5 widths (360, 390, 768, 1024, 1440) ? 2 themes on the production build: no console or hydration errors, no horizontal overflow, one `h1` per page, no unnamed controls, all 25 internal links resolve.
- Computed WCAG AA text contrast passes on every screen and duel state in both themes (the spec's secondary gray was darkened slightly from `#70746C` to `#666A62` to reach 4.5:1).
- Keyboard: skip link first, visible focus on every stop, focus-trapped matchmaking dialog with Escape, Escape-closable mobile menu.
- Motion honors `prefers-reduced-motion`; homepage loops pause when offscreen or via the "Pause animations" control; duel timers pause when the route is hidden.

## Known limitations

- `npm audit` reports 2 low-severity advisories in `dompurify`, pinned by `monaco-editor@0.57.0`. Accepted for the prototype; `npm audit fix` would downgrade Monaco without fixing them. Recheck before any public deployment.
- An unknown `/practice/<slug>` renders the 404 page but returns HTTP 200, a side effect of streaming the workspace inside Suspense under Cache Components.
- Browsers log "preloaded but not used" warnings for the three `next/font` files; fonts load correctly.
- Mobile layouts were verified by automated measurement; a pass on a physical phone is still recommended.
