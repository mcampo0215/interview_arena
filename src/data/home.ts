import type {
  FeaturedChallenge,
  MatchPreview,
  OrbitPlayer,
  TickerEvent,
  TournamentPreview,
} from "@/types";

// All homepage content is simulated demo data. No real players or results.

export const TICKER_EVENTS: readonly TickerEvent[] = [
  { id: "t1", handle: "nullpointer", action: "won a duel", detail: "Two Pointers · Medium" },
  { id: "t2", handle: "heapqueen", action: "solved", detail: "Window of Distinct Tags" },
  { id: "t3", handle: "off_by_one", action: "joined", detail: "Demo Cup bracket" },
  { id: "t4", handle: "dp_dynamo", action: "hit a 5-win streak", detail: "Dynamic Programming" },
  { id: "t5", handle: "graphwalker", action: "won a duel", detail: "Graphs · Hard" },
  { id: "t6", handle: "stack_smash", action: "solved", detail: "Balanced Bracket Runs" },
  { id: "t7", handle: "binsearcher", action: "entered", detail: "Quick Match queue" },
  { id: "t8", handle: "treetop", action: "advanced to", detail: "Demo Cup semifinal" },
];

export const FEATURED_CHALLENGE: FeaturedChallenge = {
  title: "Rotated Checkpoint Search",
  topic: "Binary Search",
  difficulty: "Medium",
  summary:
    "A sorted list of race checkpoints was rotated at an unknown pivot. Find a target checkpoint in logarithmic time.",
  estimatedMinutes: 20,
};

export const UPCOMING_TOURNAMENT: TournamentPreview = {
  name: "Friday Night Demo Cup",
  format: "Single elimination · 1v1",
  playerCount: 8,
  scheduleLabel: "Mock schedule · Friday 7:00 PM",
};

export const RECENT_MATCH: MatchPreview = {
  opponentHandle: "byte_runner",
  topic: "Sliding Window",
  outcome: "Win",
  score: "3 / 3 vs 2 / 3 sample cases",
  durationLabel: "14:08",
};

export const ORBIT_PLAYERS: readonly OrbitPlayer[] = [
  { handle: "nullpointer", initials: "NP", ring: "inner", angle: 20 },
  { handle: "heapqueen", initials: "HQ", ring: "inner", angle: 200 },
  { handle: "dp_dynamo", initials: "DD", ring: "outer", angle: 95 },
  { handle: "graphwalker", initials: "GW", ring: "outer", angle: 250 },
  { handle: "stack_smash", initials: "SS", ring: "outer", angle: 330 },
];
