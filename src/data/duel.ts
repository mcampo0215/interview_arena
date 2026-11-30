import { tierFor } from "@/lib/rank";
import type { DemoOpponent, Difficulty, DuelPlayer } from "@/types";

// All duel participants and their activity are scripted demo data. No real players are involved.

export const DUEL_MINUTES: Record<Difficulty, number> = { Easy: 10, Medium: 15, Hard: 20 };

export const DEMO_PLAYER: DuelPlayer = { handle: "you", displayName: "You", rating: 1520, tier: tierFor(1520) };

export const DEMO_OPPONENTS: Record<Difficulty, readonly DemoOpponent[]> = {
  Easy: [
    { handle: "off_by_one", displayName: "off_by_one", rating: 1180, tier: tierFor(1180), finishFraction: 0.7, style: "Careful, steady" },
    { handle: "stack_smash", displayName: "stack_smash", rating: 1340, tier: tierFor(1340), finishFraction: 0.55, style: "Fast starter" },
    { handle: "treetop", displayName: "treetop", rating: 1410, tier: tierFor(1410), finishFraction: 0.62, style: "Methodical" },
  ],
  Medium: [
    { handle: "byte_runner", displayName: "byte_runner", rating: 1495, tier: tierFor(1495), finishFraction: 0.68, style: "Tests early" },
    { handle: "heapqueen", displayName: "heapqueen", rating: 1610, tier: tierFor(1610), finishFraction: 0.58, style: "Aggressive" },
    { handle: "binsearcher", displayName: "binsearcher", rating: 1560, tier: tierFor(1560), finishFraction: 0.74, style: "Patient" },
  ],
  Hard: [
    { handle: "graphwalker", displayName: "graphwalker", rating: 1840, tier: tierFor(1840), finishFraction: 0.72, style: "Deep thinker" },
    { handle: "dp_dynamo", displayName: "dp_dynamo", rating: 1695, tier: tierFor(1695), finishFraction: 0.81, style: "Edge-case hunter" },
    { handle: "nullpointer", displayName: "nullpointer", rating: 1905, tier: tierFor(1905), finishFraction: 0.66, style: "Relentless" },
  ],
};

/** Scripted opponent milestones, expressed as fractions of the opponent's finish time. */
export const OPPONENT_SCRIPT: readonly { fraction: number; progress: number; text: string }[] = [
  { fraction: 0.06, progress: 5, text: "opened the problem" },
  { fraction: 0.22, progress: 20, text: "started writing a solution" },
  { fraction: 0.42, progress: 40, text: "ran the sample tests" },
  { fraction: 0.6, progress: 55, text: "is debugging an edge case" },
  { fraction: 0.8, progress: 80, text: "ran the sample tests again" },
  { fraction: 1, progress: 100, text: "submitted a solution" },
];
