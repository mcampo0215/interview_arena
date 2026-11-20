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
