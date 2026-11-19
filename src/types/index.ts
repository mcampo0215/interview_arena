export type Difficulty = "Easy" | "Medium" | "Hard";

export type Topic =
  | "Arrays"
  | "Hash Maps"
  | "Two Pointers"
  | "Sliding Window"
  | "Stacks"
  | "Binary Search"
  | "Trees"
  | "Graphs"
  | "Dynamic Programming";

export interface TickerEvent {
  id: string;
  handle: string;
  action: string;
  detail: string;
}

export interface FeaturedChallenge {
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  summary: string;
  estimatedMinutes: number;
}

export interface TournamentPreview {
  name: string;
  format: string;
  playerCount: number;
  scheduleLabel: string;
}

export interface MatchPreview {
  opponentHandle: string;
  topic: Topic;
  outcome: "Win" | "Loss";
  score: string;
  durationLabel: string;
}

export interface OrbitPlayer {
  handle: string;
  initials: string;
  ring: "inner" | "outer";
  angle: number;
}
