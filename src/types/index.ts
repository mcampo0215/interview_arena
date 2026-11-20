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

export type ProblemStatus = "solved" | "attempted" | "todo";

export type RankTier = "Bronze" | "Silver" | "Gold" | "Platinum";

export interface DuelPlayer {
  handle: string;
  displayName: string;
  rating: number;
  tier: RankTier;
}

export interface DemoOpponent extends DuelPlayer {
  /** Fraction of the time limit at which this scripted opponent "submits". */
  finishFraction: number;
  style: string;
}

export interface LeaderboardEntry {
  handle: string;
  rating: number;
  wins: number;
  losses: number;
  /** Positive for a win streak, negative for a losing streak. */
  streak: number;
  isYou?: boolean;
}

export interface Bracket {
  /** Exactly 8 handles in seed order (seed 1 first). */
  seeds: readonly string[];
  /** Winners for each completed round, in match order. Unplayed rounds are omitted. */
  winners: readonly (readonly string[])[];
}

export type TournamentStatus = "registration" | "full" | "live" | "completed";

export interface Tournament {
  id: string;
  name: string;
  difficulty: Difficulty;
  format: string;
  status: TournamentStatus;
  scheduleLabel: string;
  capacity: number;
  registered: number;
  bracket?: Bracket;
}

export interface MatchRecord {
  id: number;
  opponent: string;
  problemSlug: string;
  outcome: "Win" | "Loss";
  ratingDelta: number;
  durationLabel: string;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface CoachInsight {
  topic: Topic;
  score: number;
  matches: number;
  note: string;
}

/** A sample case shown to the user. Expected outputs are authored, never computed from user code. */
export interface TestCase {
  input: string;
  expected: string;
  explanation?: string;
}

export interface Problem {
  slug: string;
  title: string;
  topic: Topic;
  difficulty: Difficulty;
  /** Mock progress for the demo player; not persisted anywhere. */
  status: ProblemStatus;
  estimatedMinutes: number;
  summary: string;
  statement: string[];
  sampleTests: TestCase[];
  constraints: string[];
  hints: string[];
  /** Size of the hidden suite a real judge would run. Displayed only; nothing is executed. */
  hiddenTestCount: number;
  starterCode: string;
}

export type ProblemSummary = Pick<
  Problem,
  "slug" | "title" | "topic" | "difficulty" | "status" | "estimatedMinutes" | "summary"
>;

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
