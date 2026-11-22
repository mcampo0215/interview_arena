import type { Achievement, CoachInsight, MatchRecord } from "@/types";

// Demo player profile. Not tied to any account; nothing here is persisted.

export const PROFILE = {
  handle: "you",
  displayName: "Demo Player",
  rating: 1520,
  /** Rating after each of the last 14 demo matches, oldest first. */
  ratingHistory: [1200, 1235, 1260, 1248, 1290, 1330, 1312, 1365, 1410, 1398, 1455, 1490, 1475, 1520],
} as const;

/** Problems the demo player has "solved"; used only by the illustrative coach recommendations. */
export const DEMO_SOLVED_SLUGS: readonly string[] = [
  "ticket-pair-budget",
  "balance-point-index",
  "balanced-bracket-runs",
  "tree-level-averages",
  "stair-sprint-ways",
];

/** Newest first. Deltas match the last eight steps of PROFILE.ratingHistory. */
export const MATCH_HISTORY: readonly MatchRecord[] = [
  { id: 14, opponent: "byte_runner", problemSlug: "window-of-distinct-tags", outcome: "Win", ratingDelta: 45, durationLabel: "14:08" },
  { id: 13, opponent: "heapqueen", problemSlug: "next-warmer-reading", outcome: "Loss", ratingDelta: -15, durationLabel: "15:00" },
  { id: 12, opponent: "treetop", problemSlug: "mirror-handle-check", outcome: "Win", ratingDelta: 35, durationLabel: "07:42" },
  { id: 11, opponent: "lambda_lux", problemSlug: "closest-pair-sum", outcome: "Win", ratingDelta: 57, durationLabel: "11:19" },
  { id: 10, opponent: "binsearcher", problemSlug: "rotated-checkpoint-search", outcome: "Loss", ratingDelta: -12, durationLabel: "13:55" },
  { id: 9, opponent: "stack_smash", problemSlug: "balanced-bracket-runs", outcome: "Win", ratingDelta: 45, durationLabel: "06:30" },
  { id: 8, opponent: "trie_hard", problemSlug: "tree-level-averages", outcome: "Win", ratingDelta: 53, durationLabel: "09:12" },
  { id: 7, opponent: "segfault_sam", problemSlug: "fewest-tokens", outcome: "Loss", ratingDelta: -18, durationLabel: "15:00" },
];

export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: "first-duel", title: "First Blood", description: "Finish your first duel.", unlocked: true },
  { id: "streak-3", title: "Hat Trick", description: "Win three duels in a row.", unlocked: true },
  { id: "gold", title: "Gold Standard", description: "Reach the Gold tier.", unlocked: true },
  { id: "speed", title: "Speedrunner", description: "Submit within 7 minutes.", unlocked: true },
  { id: "all-topics", title: "Well Rounded", description: "Win a duel in every topic.", unlocked: false },
  { id: "platinum", title: "Platinum Push", description: "Reach the Platinum tier.", unlocked: false },
];

/** Illustrative topic scores for the demo player. Not computed from any code. */
export const SKILLS: readonly CoachInsight[] = [
  { topic: "Arrays", score: 82, matches: 6, note: "Consistently quick on prefix-sum style problems." },
  { topic: "Hash Maps", score: 78, matches: 5, note: "Reaches for a dictionary early, which usually pays off." },
  { topic: "Two Pointers", score: 71, matches: 4, note: "Solid, but sometimes misses the tie-breaking rule." },
  { topic: "Stacks", score: 69, matches: 3, note: "Good instincts; practise monotonic-stack variants." },
  { topic: "Sliding Window", score: 64, matches: 4, note: "Window shrink conditions take a few runs to settle." },
  { topic: "Trees", score: 58, matches: 3, note: "Recursion is fine; level-order traversal is slower." },
  { topic: "Binary Search", score: 48, matches: 3, note: "Off-by-one boundaries cost the most time here." },
  { topic: "Graphs", score: 41, matches: 2, note: "Few matches so far; topological order is new ground." },
  { topic: "Dynamic Programming", score: 36, matches: 2, note: "State definition is the main sticking point." },
];

export const SAMPLE_FEEDBACK = {
  opponent: "byte_runner",
  problemSlug: "window-of-distinct-tags",
  points: [
    { label: "Pacing", text: "You started typing within the first two minutes and submitted at 14:08, leaving little margin before the 15:00 limit." },
    { label: "Testing rhythm", text: "One sample run before submitting. A second run after the final edit is a cheap safety check." },
    { label: "What to review", text: "Sliding-window problems hinge on when to shrink the window. Rehearse the invariant aloud before coding." },
    { label: "Next drill", text: "Try Shortest Sprint Window to practise the shrink-while-valid pattern." },
  ],
} as const;
