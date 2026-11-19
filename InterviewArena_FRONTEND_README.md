# InterviewArena — Frontend Implementation Specification

> **For:** GitHub Copilot Agent in VS Code (Claude Opus recommended)  
> **Project:** `C:\Users\Matthew\interview_arena`  
> **Stage:** Frontend-only prototype, Software Engineering audience only  
> **Status:** Approved development environment; implementation not yet started

## 0. Agent operating contract

Read this document completely before changing files. Inspect the actual repository and installed dependencies first. **Do not recreate the Next.js project or overwrite existing setup files.** Implement in small, reviewable phases, validate each phase, and summarize changed files and test results. Ask for approval before system-level installations, destructive commands, dependency major upgrades, Git pushes, or changes that affect security posture. Never claim mocked features are real.

**Important setup facts supplied by the owner:** Windows PowerShell 5.1 with Restricted execution policy; use `npm.cmd` and `npx.cmd` as needed. Next.js 16.4.6, React 19.3, TypeScript 5, Tailwind CSS 4, Motion, Lucide React, and Monaco React are installed. Existing project uses `src/`, App Router, and `@/*`. Existing lint and build passed. Git has one initial commit and uncommitted dependency/.gitignore changes. No GitHub remote yet. The npm audit reported 14 high-severity findings that **must be reviewed before installing additional packages or recommending fixes**; do not use `npm audit fix --force`.

### First action: preflight, no UI implementation yet

1. Inspect `package.json`, `src/app`, `.gitignore`, `tsconfig.json`, and `git status`.
2. Run `npm.cmd audit --json` (or `npm.cmd audit` if easier to review) and summarize each distinct advisory/package, severity, production/dev dependency exposure, and safe remediation path. Do not install or upgrade anything without approval.
3. Confirm existing packages and Next.js scripts; run `npm.cmd run lint` and `npm.cmd run build`.
4. Explain any outstanding setup changes and ask the owner to approve the first implementation phase. Do not automatically commit or push.

## 1. Product vision

InterviewArena is a **competition-first Software Engineering interview practice platform**. Users should feel like they are entering a modern competitive arena, not an enterprise SaaS dashboard. The first prototype focuses exclusively on SWE algorithms/data structures, coding challenges, and competitive 1v1 duels. **Do not include Data Engineering, Cybersecurity, Data Science, or other tracks in V1 navigation, filters, sample data, or copy.** Future tracks may be added later without redesigning the architecture.

### Product principles

- Visually distinctive: predominantly warm white/off-white, bold black typography, restrained electric-lime accents, dark coding editor.
- Editorial, kinetic, esports-inspired consumer experience; **avoid generic SaaS sidebars, KPI grids, heavy gradients, excessive glassmorphism, and neon-on-black pages**.
- Continuously animated visual components, not merely route transitions: orbital/radar hero, ambient particle movement, floating match cards, pulsing live states, animated progress, ticker, and skill visualizations.
- Animations must respect `prefers-reduced-motion`, remain performant, and never interfere with editing or reading.
- Responsive on mobile, tablet, and desktop. Desktop is the primary coding surface; mobile must still present readable, usable navigation, problems, and match states.
- No fake real-world metrics or testimonials. Clearly label simulated opponent activity, AI feedback, and judging as demo content.

## 2. Scope boundaries

### Build now (interactive frontend using mock data)

1. Landing / command center.
2. SWE problem explorer and solo practice.
3. Full-screen coding workspace with editable Monaco editor.
4. 1v1 duel experience with matchmaking simulation, versus animation, timer, opponent mock activity, submission states, and result screen.
5. Tournaments and bracket visualization (mock).
6. Rankings / leaderboards (mock).
7. AI Coach / progress insights (clearly demo feedback).
8. Player profile and match history (mock).
9. Shared design system, responsive navigation, accessibility, and motion design.

### Do **not** build yet

- No real user accounts, passwords, authentication, billing, or persistent user data.
- No server-side API, WebSockets, database, Redis, Judge0, Docker, real multiplayer, or actual ranked matchmaking.
- No execution of arbitrary Python/JavaScript from Monaco using `eval`, `Function`, shell, browser sandbox hacks, or client-side simulation marketed as real judging.
- No LLM API integration, real AI coaching, real security/complexity assessment, or claims that code was executed.
- No cross-discipline arenas.

## 3. Technical stack and architecture

Use the installed Next.js App Router, TypeScript, Tailwind CSS, `motion` (`motion/react`), `lucide-react`, and `@monaco-editor/react`. Avoid adding packages without explaining the need and getting approval. Use Next.js client components only where interaction requires them. Monaco must be dynamically loaded client-side to avoid SSR issues. Prefer accessible semantic HTML and small composable React components.

Suggested structure (adapt to the existing repository):

```text
src/
  app/
    layout.tsx
    page.tsx
    practice/page.tsx
    practice/[slug]/page.tsx
    duel/page.tsx
    tournaments/page.tsx
    rankings/page.tsx
    coach/page.tsx
    profile/page.tsx
    globals.css
  components/
    layout/             # top navigation, mobile navigation, page shell
    ui/                 # buttons, badges, modal, tabs, cards, toast
    motion/             # orbit, ticker, ambient effects, progress
    editor/             # Monaco wrapper, editor toolbar, test console
  features/
    practice/
    duel/
    tournaments/
    rankings/
    coach/
    profile/
  data/                 # typed mock problems, players, matches, brackets
  hooks/
  lib/
  types/
public/
```

Use strongly typed mock data, deterministic demo state, and a clear separation between presentation and future services. Prefer data interfaces such as `Problem`, `TestCase`, `Player`, `Match`, `Submission`, `Tournament`, `LeaderboardEntry`, `CoachInsight`. No `any` unless justified. Keep UI state in React; don't introduce a global state library without a clear need.

## 4. Visual design specification

### Palette

- Background: `#F7F7F3` or similar warm white.
- Foreground: `#111210`.
- Secondary gray: `#70746C`.
- Accent lime: `#D8FF42`.
- Dark editor surface: `#111315`.
- Borders: restrained neutral gray.
- Use CSS variables or Tailwind theme tokens for consistency.

### Typography and layout

Use a strong display font for oversized headings (e.g., Archivo Black) and a readable sans-serif for body (e.g., Manrope), with monospace for coding metadata. Fonts may be loaded using `next/font/google` if network access permits; provide local/system fallbacks. Prefer a horizontal top navigation, spacious page layouts, asymmetrical editorial compositions, bold labels, and tasteful oversized type. No permanent left dashboard sidebar.

### Motion

Create a visually alive homepage with an animated orbit/radar motif and subtle moving accents. Animate opponent progress, live indicators, match countdown, score reveals, bracket highlights, and card hover responses. Avoid excessive animation on every text element. Respect reduced-motion and pause or minimize expensive animations in background tabs where feasible.

## 5. Screens and required interactions

### A. Landing / command center (`/`)

- Hero with memorable headline, animated orbit/radar visual, prominent **Start a Duel** and **Practice Solo** calls to action.
- Compact featured challenge, upcoming tournament preview, recent match preview, and moving competition ticker with explicitly simulated data.
- Top nav links: Home, Practice, Duels, Tournaments, Rankings, Coach, Profile.
- All CTAs must navigate or perform meaningful demo interactions.

### B. Practice explorer (`/practice`)

- Searchable, filterable problem list by topic (arrays, hash maps, two pointers, sliding window, stacks, binary search, trees, graphs, dynamic programming), difficulty (Easy/Medium/Hard), and status (mock).
- At least 12 coherent sample SWE problems, with realistic titles, statements, constraints, examples, and starter code; avoid copying copyrighted problem statements verbatim.
- Clicking a problem opens its workspace.
- Filters, sorting, and search should actually update the visible list.

### C. Coding workspace (`/practice/[slug]`)

- Responsive split layout: problem description/examples/constraints, Monaco editor, and results console.
- Language selector may initially expose **Python** only; don't imply execution of other languages.
- Editable starter code, reset-to-starter action, and simulated **Run** / **Submit** buttons.
- Results console with sample inputs, expected outputs, and explicitly labeled **DEMO RESULT — code not executed**. Do not judge arbitrary edited code using keyword heuristics or present fabricated correctness as verified.
- Distinguish `Run` from `Submit` visually even though both are mock interactions. Provide deterministic illustrative feedback and a clear note that real judging comes in the backend phase.
- Maintain unsaved code in local React state while navigating within the workspace; browser storage optional only after owner approval.

### D. Duel / competitive coding (`/duel`)

- Entry state: select difficulty, invite friend (mock link or simulated room), or quick match (mock).
- Matchmaking overlay: animated radar/search and **Finding a demo opponent** label; ability to cancel.
- Versus intro: player cards, rank emblems, countdown animation.
- Match workspace: shared problem statement, Monaco editor, timer, your submission status, simulated opponent progress, and event feed.
- Opponent progress must be labeled simulated and may be deterministic; never claim a real human is connected.
- Provide start/pause/reset demo controls, simulated timeout, demo submission outcome, and end-of-match results.
- Avoid automatically declaring the user's edited code correct; any result must explicitly say it is simulated.
- UI state machine should be explicit (e.g., `idle → searching → intro → active → results`) with sensible reset/cancel behavior and no stuck timers.

### E. Tournaments (`/tournaments`)

- Tournament cards with mock schedules and participation states.
- Bracket visualization for an 8-player demo tournament, with round progression animations and accessible text fallback on mobile.
- Registration button updates local demo state, not a server.

### F. Rankings (`/rankings`)

- Mock leaderboard with rank, username, rating, wins, streak, and a visual rank tier.
- Working search/filter or timeframe tabs; if timeframe has no distinct data, do not present it as a real filter.
- Clear **Demo leaderboard** label.

### G. Coach (`/coach`)

- Demo skill profile by topic, animated progress bars, practice recommendations, and example post-match feedback.
- Mark feedback **Illustrative AI coach preview — no model connected**.
- Do not infer Big-O or optimality from arbitrary editor text.

### H. Profile (`/profile`)

- Mock player identity, rank progression, achievements, match history, and topic strengths.
- Profile personalization controls may update local UI state.
- No real login or account persistence.

## 6. Interaction and accessibility standards

- Every visible button/link has a real navigation target or meaningful local demo action; no dead controls.
- Use accessible labels, visible keyboard focus, sensible tab order, proper button semantics, dialog focus management, and color contrast.
- Use clear loading/empty/error/demo states.
- On mobile, navigation must be usable without horizontal page overflow. Code editor and panels may stack; maintain touch-friendly controls.
- Use responsive widths at ~360px, 390px, 768px, 1024px, and 1440px.
- Provide a reduced-motion alternative for continuous animation.
- Avoid layout shifts, runaway intervals, memory leaks, and client/server hydration mismatches.

## 7. Implementation phases — STOP for approval after each

### Phase 1: Foundation and design system

Build navigation, theme tokens, typography, reusable UI primitives, page shell, responsive layout, and homepage hero with kinetic animation. Create placeholder routes for remaining pages so navigation works. Run lint/build. Ask owner to inspect screenshots/browser before Phase 2.

### Phase 2: Practice and editor

Create typed problem data, searchable/filterable practice page, problem detail page, dynamically loaded Monaco editor, Python starter code, reset action, and clearly simulated run/submit console. Validate responsiveness, editor behavior, lint/build. Stop for approval.

### Phase 3: Duel experience

Implement demo matchmaking state machine, versus intro, timer, duel editor, simulated opponent activity, event feed, submission UI, results, and cancel/reset flows. Test cleanup and reduced motion. Stop for approval.

### Phase 4: Competition ecosystem

Build mock tournaments/brackets, rankings, player profile, and coach preview with working local interactions. Stop for approval.

### Phase 5: Polish and QA

Audit responsive design, keyboard navigation, motion preferences, loading/empty states, dead links, console errors, lint/build, and basic browser smoke tests. Refine visual consistency and animations. Produce a clear handoff summary and list of backend integration points. Stop for owner acceptance.

**Do not start the next phase automatically.** Ask the owner to review and approve the current phase. Keep commits small and descriptive, but ask before committing if that is the owner's preference.

## 8. Verification and acceptance criteria

For every phase:

1. Run `npm.cmd run lint`.
2. Run `npm.cmd run build`.
3. Start `npm.cmd run dev` and provide the local URL.
4. Verify affected interactions in a browser when tooling is available; report any tests not run rather than inventing results.
5. Check responsive layouts at desktop and mobile widths.
6. Verify no React errors or hydration warnings in the console.
7. Summarize changed files, behavior, limitations, and exact commands/results.

Final frontend acceptance requires: all eight screens navigable, responsive design, functioning filters and demo state transitions, editable Monaco Python editor, clear mock-versus-real disclosures, visible continuous animations with reduced-motion support, no dead CTAs, and passing lint/build.

## 9. Future backend integration (documentation only)

Design components to eventually support authentication, persistent problems/submissions, server-side sandboxed code judging, real-time room synchronization, friend invitations, matchmaking, ratings, and AI feedback. Do not implement these services in frontend V1. Correctness should eventually come from server-run test cases; performance/complexity ranking requires a carefully specified judging method rather than an LLM guess.

## 10. Recommended initial Copilot prompt

> Read `InterviewArena_FRONTEND_README.md` in full. First inspect the existing repository and complete **Section 0 preflight only**. Review the 14 high-severity npm audit findings without force-upgrading dependencies, report what you found, and ask for my approval before implementing Phase 1. Do not create a new project, change system settings, push to GitHub, or implement backend services.

After preflight approval:

> Implement **Phase 1 only** of `InterviewArena_FRONTEND_README.md`. Follow the visual design and accessibility requirements. Preserve the existing Next.js setup, use the installed dependencies, run lint/build, and provide a concise report with the files changed and the URL for review. Stop before Phase 2.
