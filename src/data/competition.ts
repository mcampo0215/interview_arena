import type { LeaderboardEntry, Tournament } from "@/types";

// Fictional players and events for the prototype. Nothing here reflects real people or results.

export const LEADERBOARD: readonly LeaderboardEntry[] = [
  { handle: "nullpointer", rating: 1905, wins: 88, losses: 31, streak: 6 },
  { handle: "graphwalker", rating: 1840, wins: 74, losses: 29, streak: 3 },
  { handle: "big_o_bianca", rating: 1788, wins: 69, losses: 33, streak: -1 },
  { handle: "dp_dynamo", rating: 1695, wins: 61, losses: 35, streak: 2 },
  { handle: "recursion_rae", rating: 1672, wins: 57, losses: 34, streak: 4 },
  { handle: "heapqueen", rating: 1610, wins: 52, losses: 31, streak: 1 },
  { handle: "segfault_sam", rating: 1588, wins: 49, losses: 38, streak: -2 },
  { handle: "binsearcher", rating: 1560, wins: 47, losses: 36, streak: 2 },
  { handle: "you", rating: 1520, wins: 23, losses: 14, streak: 1, isYou: true },
  { handle: "byte_runner", rating: 1495, wins: 41, losses: 37, streak: -1 },
  { handle: "lambda_lux", rating: 1470, wins: 36, losses: 30, streak: 3 },
  { handle: "trie_hard", rating: 1442, wins: 33, losses: 32, streak: 0 },
  { handle: "treetop", rating: 1410, wins: 30, losses: 29, streak: -3 },
  { handle: "mergesort_mo", rating: 1385, wins: 27, losses: 28, streak: 1 },
  { handle: "stack_smash", rating: 1340, wins: 25, losses: 27, streak: 2 },
  { handle: "hash_brown", rating: 1302, wins: 22, losses: 26, streak: -1 },
  { handle: "queue_tip", rating: 1265, wins: 18, losses: 24, streak: 1 },
  { handle: "pivot_pia", rating: 1231, wins: 15, losses: 21, streak: -2 },
  { handle: "off_by_one", rating: 1180, wins: 12, losses: 19, streak: 1 },
  { handle: "bitwise_ben", rating: 1122, wins: 9, losses: 17, streak: -4 },
];

export const TOURNAMENTS: readonly Tournament[] = [
  {
    id: "friday-night-demo-cup",
    name: "Friday Night Demo Cup",
    difficulty: "Medium",
    format: "Single elimination · 1v1",
    status: "registration",
    scheduleLabel: "Mock schedule · Friday 7:00 PM",
    capacity: 8,
    registered: 5,
  },
  {
    id: "graph-gauntlet",
    name: "Weekend Graph Gauntlet",
    difficulty: "Hard",
    format: "Single elimination · 1v1",
    status: "full",
    scheduleLabel: "Mock schedule · Saturday 2:00 PM",
    capacity: 8,
    registered: 8,
  },
  {
    id: "sliding-window-sprint",
    name: "Sliding Window Sprint",
    difficulty: "Medium",
    format: "Single elimination · 1v1",
    status: "live",
    scheduleLabel: "Simulated live · semifinals next",
    capacity: 8,
    registered: 8,
    bracket: {
      seeds: ["heapqueen", "binsearcher", "byte_runner", "lambda_lux", "treetop", "stack_smash", "off_by_one", "queue_tip"],
      winners: [["heapqueen", "lambda_lux", "byte_runner", "binsearcher"]],
    },
  },
  {
    id: "autumn-arrays-open",
    name: "Autumn Arrays Open",
    difficulty: "Hard",
    format: "Single elimination · 1v1",
    status: "completed",
    scheduleLabel: "Completed · mock results",
    capacity: 8,
    registered: 8,
    bracket: {
      seeds: ["nullpointer", "graphwalker", "dp_dynamo", "segfault_sam", "recursion_rae", "big_o_bianca", "trie_hard", "hash_brown"],
      winners: [
        ["nullpointer", "recursion_rae", "dp_dynamo", "graphwalker"],
        ["nullpointer", "graphwalker"],
        ["graphwalker"],
      ],
    },
  },
];
