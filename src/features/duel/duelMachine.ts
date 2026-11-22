import { DEMO_OPPONENTS, DUEL_MINUTES, OPPONENT_SCRIPT } from "@/data/duel";
import { PROBLEMS } from "@/data/problems";
import type { DemoOpponent, Difficulty, ProblemContent } from "@/types";

export type DuelPhase = "idle" | "searching" | "intro" | "active" | "results";
export type EndReason = "submitted" | "timeout" | "forfeit";

export const SEARCH_MS = 3000;
export const INTRO_COUNT = 3;
export const SUBMIT_MS = 1200;

export interface FeedEvent {
  at: number;
  actor: "you" | "opponent" | "system";
  text: string;
}

export interface DuelState {
  phase: DuelPhase;
  difficulty: Difficulty;
  /** Increments per queued match; deterministically picks the problem and opponent. */
  matchNumber: number;
  /** Intro countdown: 3, 2, 1, then 0 shows "Go". */
  countdown: number;
  elapsed: number;
  paused: boolean;
  submitting: boolean;
  runs: number;
  edited: boolean;
  userEvents: FeedEvent[];
  submittedAt: number | null;
  endReason: EndReason | null;
}

export type DuelAction =
  | { type: "SET_DIFFICULTY"; difficulty: Difficulty }
  | { type: "QUEUE" }
  | { type: "CANCEL" }
  | { type: "MATCH_FOUND" }
  | { type: "COUNTDOWN" }
  | { type: "TICK" }
  | { type: "TOGGLE_PAUSE" }
  | { type: "PAUSE" }
  | { type: "EDIT" }
  | { type: "RUN" }
  | { type: "SUBMIT" }
  | { type: "SUBMIT_DONE" }
  | { type: "SIMULATE_TIMEOUT" }
  | { type: "FORFEIT" }
  | { type: "RESET" };

export const initialDuelState: DuelState = {
  phase: "idle",
  difficulty: "Medium",
  matchNumber: 0,
  countdown: INTRO_COUNT,
  elapsed: 0,
  paused: false,
  submitting: false,
  runs: 0,
  edited: false,
  userEvents: [],
  submittedAt: null,
  endReason: null,
};

export interface MatchSetup {
  problem: ProblemContent;
  opponent: DemoOpponent;
  durationSec: number;
  opponentFinishSec: number;
}

export function getMatchSetup(state: Pick<DuelState, "difficulty" | "matchNumber">): MatchSetup {
  const pool = PROBLEMS.filter((problem) => problem.difficulty === state.difficulty);
  const opponents = DEMO_OPPONENTS[state.difficulty];
  const index = Math.max(state.matchNumber - 1, 0);
  const durationSec = DUEL_MINUTES[state.difficulty] * 60;
  const opponent = opponents[index % opponents.length];
  return {
    problem: pool[index % pool.length],
    opponent,
    durationSec,
    opponentFinishSec: Math.round(durationSec * opponent.finishFraction),
  };
}

export function opponentTimeline(setup: MatchSetup): FeedEvent[] {
  return OPPONENT_SCRIPT.map((step) => ({
    at: Math.round(setup.opponentFinishSec * step.fraction),
    actor: "opponent" as const,
    text: step.text,
  }));
}

export function opponentProgress(setup: MatchSetup, elapsed: number): number {
  let progress = 0;
  for (const step of OPPONENT_SCRIPT) {
    if (Math.round(setup.opponentFinishSec * step.fraction) <= elapsed) progress = step.progress;
  }
  return progress;
}

export type OutcomeKind = "win" | "loss";

/** Simulated outcome decided only by submission timing; user code is never judged. */
export function getOutcome(state: DuelState, setup: MatchSetup): { kind: OutcomeKind; title: string; detail: string } {
  if (state.endReason === "forfeit") {
    return { kind: "loss", title: "Simulated loss", detail: "You ended the match before submitting." };
  }
  if (state.endReason === "submitted" && state.submittedAt !== null && state.submittedAt < setup.opponentFinishSec) {
    return { kind: "win", title: "Simulated win", detail: "You submitted before the demo opponent." };
  }
  if (state.endReason === "submitted") {
    return { kind: "loss", title: "Simulated loss", detail: "The demo opponent submitted before you." };
  }
  return { kind: "loss", title: "Time expired", detail: "The clock ran out before you submitted." };
}

function freshMatch(state: DuelState): DuelState {
  return {
    ...initialDuelState,
    difficulty: state.difficulty,
    matchNumber: state.matchNumber + 1,
    phase: "searching",
  };
}

function finish(state: DuelState, endReason: EndReason, elapsed = state.elapsed): DuelState {
  return {
    ...state,
    phase: "results",
    elapsed,
    paused: false,
    submitting: false,
    endReason,
    submittedAt: endReason === "submitted" ? elapsed : null,
  };
}

export function duelReducer(state: DuelState, action: DuelAction): DuelState {
  const active = state.phase === "active";
  switch (action.type) {
    case "SET_DIFFICULTY":
      return state.phase === "idle" ? { ...state, difficulty: action.difficulty } : state;
    case "QUEUE":
      return state.phase === "idle" || state.phase === "results" ? freshMatch(state) : state;
    case "CANCEL":
      return state.phase === "searching" || state.phase === "intro"
        ? { ...initialDuelState, difficulty: state.difficulty, matchNumber: state.matchNumber }
        : state;
    case "MATCH_FOUND":
      return state.phase === "searching" ? { ...state, phase: "intro", countdown: INTRO_COUNT } : state;
    case "COUNTDOWN":
      if (state.phase !== "intro") return state;
      return state.countdown > 0 ? { ...state, countdown: state.countdown - 1 } : { ...state, phase: "active" };
    case "TICK": {
      if (!active || state.paused || state.submitting) return state;
      const elapsed = state.elapsed + 1;
      return elapsed >= getMatchSetup(state).durationSec ? finish(state, "timeout", elapsed) : { ...state, elapsed };
    }
    case "TOGGLE_PAUSE":
      return active && !state.submitting ? { ...state, paused: !state.paused } : state;
    case "PAUSE":
      return active && !state.submitting ? { ...state, paused: true } : state;
    case "EDIT":
      return active && !state.edited ? { ...state, edited: true } : state;
    case "RUN":
      if (!active || state.paused || state.submitting) return state;
      return {
        ...state,
        runs: state.runs + 1,
        userEvents: [...state.userEvents, { at: state.elapsed, actor: "you", text: "ran the sample tests (demo, not executed)" }],
      };
    case "SUBMIT":
      if (!active || state.paused || state.submitting) return state;
      return {
        ...state,
        submitting: true,
        userEvents: [...state.userEvents, { at: state.elapsed, actor: "you", text: "submitted a final answer (demo)" }],
      };
    case "SUBMIT_DONE":
      return active && state.submitting ? finish(state, "submitted") : state;
    case "SIMULATE_TIMEOUT":
      return active ? finish(state, "timeout", getMatchSetup(state).durationSec) : state;
    case "FORFEIT":
      return active ? finish(state, "forfeit") : state;
    case "RESET":
      return { ...initialDuelState, difficulty: state.difficulty, matchNumber: state.matchNumber };
  }
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
