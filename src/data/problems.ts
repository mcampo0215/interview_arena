import type { Difficulty, Problem, ProblemSummary, Topic } from "@/types";

// Original practice problems written for this prototype. Expected outputs were worked by hand.

const TREE_NODE = `class TreeNode:
    def __init__(self, val: int = 0, left: "Optional[TreeNode]" = None, right: "Optional[TreeNode]" = None):
        self.val = val
        self.left = left
        self.right = right`;

export const PROBLEMS: readonly Problem[] = [
  {
    slug: "ticket-pair-budget",
    title: "Ticket Pair Budget",
    topic: "Hash Maps",
    difficulty: "Easy",
    status: "solved",
    estimatedMinutes: 10,
    summary: "Find the two tickets whose prices add up exactly to your budget.",
    statement: [
      "You are given `prices`, a list of ticket prices, and an integer `budget`.",
      "Return the indices `[i, j]` with `i < j` of the two different tickets whose prices add up exactly to `budget`. Exactly one valid pair exists.",
    ],
    sampleTests: [
      { input: "prices = [12, 7, 3, 9], budget = 16", expected: "[1, 3]", explanation: "7 + 9 = 16." },
      { input: "prices = [5, 5, 1], budget = 10", expected: "[0, 1]" },
    ],
    constraints: ["2 ≤ len(prices) ≤ 10⁵", "1 ≤ prices[i] ≤ 10⁹", "Exactly one pair sums to budget."],
    hints: ["For each price, which partner price would complete the budget?", "A dictionary from price to index answers that in O(1)."],
    hiddenTestCount: 24,
    starterCode: `from typing import List


def ticket_pair(prices: List[int], budget: int) -> List[int]:
    pass
`,
  },
  {
    slug: "balance-point-index",
    title: "Balance Point Index",
    topic: "Arrays",
    difficulty: "Easy",
    status: "solved",
    estimatedMinutes: 10,
    summary: "Locate the index where the left and right sums are equal.",
    statement: [
      "Given a list of integers `nums`, return the leftmost index `i` such that the sum of elements strictly to the left of `i` equals the sum of elements strictly to the right of `i`.",
      "If no such index exists, return `-1`. An empty side sums to 0.",
    ],
    sampleTests: [
      { input: "nums = [3, 1, 5, 2, 2]", expected: "2", explanation: "Left of index 2: 3 + 1 = 4. Right: 2 + 2 = 4." },
      { input: "nums = [1, 2, 3]", expected: "-1" },
    ],
    constraints: ["1 ≤ len(nums) ≤ 10⁴", "-1000 ≤ nums[i] ≤ 1000"],
    hints: ["Compute the total once.", "Track a running left sum; the right sum is total − left − nums[i]."],
    hiddenTestCount: 20,
    starterCode: `from typing import List


def balance_point(nums: List[int]) -> int:
    pass
`,
  },
  {
    slug: "mirror-handle-check",
    title: "Mirror Handle Check",
    topic: "Two Pointers",
    difficulty: "Easy",
    status: "attempted",
    estimatedMinutes: 10,
    summary: "Decide whether a player handle reads the same in both directions.",
    statement: [
      "A player handle is a *mirror handle* if, after removing every non-alphanumeric character and ignoring letter case, it reads the same forwards and backwards.",
      "Given a string `handle`, return `True` if it is a mirror handle and `False` otherwise.",
    ],
    sampleTests: [
      { input: 'handle = "Race_Car!"', expected: "True", explanation: 'Cleaned, it becomes "racecar".' },
      { input: 'handle = "arena-42"', expected: "False" },
    ],
    constraints: ["1 ≤ len(handle) ≤ 2 × 10⁵", "handle contains printable ASCII characters."],
    hints: ["Walk one pointer from each end, skipping characters that are not alphanumeric."],
    hiddenTestCount: 22,
    starterCode: `def is_mirror_handle(handle: str) -> bool:
    pass
`,
  },
  {
    slug: "closest-pair-sum",
    title: "Closest Pair Sum",
    topic: "Two Pointers",
    difficulty: "Medium",
    status: "todo",
    estimatedMinutes: 20,
    summary: "In a sorted list, find the pair sum nearest to a target.",
    statement: [
      "You are given a list `nums` sorted in ascending order and an integer `target`.",
      "Choose two different indices and return the sum of their values that is closest to `target`. If two sums are equally close, return the smaller sum.",
    ],
    sampleTests: [
      {
        input: "nums = [1, 4, 6, 9, 12], target = 14",
        expected: "13",
        explanation: "13 (1 + 12) and 15 (6 + 9) are both 1 away; the smaller sum wins.",
      },
      { input: "nums = [2, 3, 8], target = 11", expected: "11" },
    ],
    constraints: ["2 ≤ len(nums) ≤ 10⁵", "nums is sorted ascending", "-10⁶ ≤ nums[i], target ≤ 10⁶"],
    hints: ["Start with pointers at both ends.", "Move the pointer that brings the sum toward the target."],
    hiddenTestCount: 28,
    starterCode: `from typing import List


def closest_pair_sum(nums: List[int], target: int) -> int:
    pass
`,
  },
  {
    slug: "window-of-distinct-tags",
    title: "Window of Distinct Tags",
    topic: "Sliding Window",
    difficulty: "Medium",
    status: "attempted",
    estimatedMinutes: 20,
    summary: "Longest stretch of tags using at most k distinct values.",
    statement: [
      "Each character of the string `tags` represents one tag in a stream. Given an integer `k`, return the length of the longest contiguous substring that contains at most `k` distinct characters.",
    ],
    sampleTests: [
      { input: 'tags = "abaccc", k = 2', expected: "4", explanation: '"accc" uses only a and c.' },
      { input: 'tags = "zzz", k = 1', expected: "3" },
    ],
    constraints: ["1 ≤ len(tags) ≤ 10⁵", "1 ≤ k ≤ 26", "tags contains lowercase English letters."],
    hints: ["Grow the window to the right; shrink from the left whenever it holds more than k distinct tags.", "Keep counts in a dictionary."],
    hiddenTestCount: 30,
    starterCode: `def longest_tag_window(tags: str, k: int) -> int:
    pass
`,
  },
  {
    slug: "shortest-sprint-window",
    title: "Shortest Sprint Window",
    topic: "Sliding Window",
    difficulty: "Medium",
    status: "todo",
    estimatedMinutes: 20,
    summary: "Smallest run of consecutive laps that reaches a distance goal.",
    statement: [
      "`distances` lists the distance of each lap, all positive. Return the minimum length of a contiguous run of laps whose total is at least `target`.",
      "If no run reaches the target, return `0`.",
    ],
    sampleTests: [
      { input: "distances = [1, 4, 2, 2, 5, 1], target = 7", expected: "2", explanation: "[2, 5] totals 7." },
      { input: "distances = [1, 1, 1], target = 5", expected: "0" },
    ],
    constraints: ["1 ≤ len(distances) ≤ 10⁵", "1 ≤ distances[i] ≤ 10⁴", "1 ≤ target ≤ 10⁹"],
    hints: ["Because values are positive, shrinking the window always lowers the sum."],
    hiddenTestCount: 26,
    starterCode: `from typing import List


def shortest_sprint(distances: List[int], target: int) -> int:
    pass
`,
  },
  {
    slug: "max-reading-each-window",
    title: "Max Reading per Window",
    topic: "Sliding Window",
    difficulty: "Hard",
    status: "todo",
    estimatedMinutes: 35,
    summary: "Report the maximum sensor reading in every window of size k.",
    statement: [
      "Given a list `readings` and a window size `k`, slide a window of length `k` from left to right one step at a time.",
      "Return a list containing the maximum reading inside each window position. Aim for O(n) overall.",
    ],
    sampleTests: [
      {
        input: "readings = [4, 2, 12, 3, 8, 1], k = 3",
        expected: "[12, 12, 12, 8]",
        explanation: "Windows: [4,2,12], [2,12,3], [12,3,8], [3,8,1].",
      },
      { input: "readings = [5], k = 1", expected: "[5]" },
    ],
    constraints: ["1 ≤ k ≤ len(readings) ≤ 10⁵", "-10⁴ ≤ readings[i] ≤ 10⁴"],
    hints: ["Keep a deque of indices whose readings are in decreasing order.", "Drop indices that fall out of the window from the front."],
    hiddenTestCount: 32,
    starterCode: `from typing import List


def window_maxima(readings: List[int], k: int) -> List[int]:
    pass
`,
  },
  {
    slug: "balanced-bracket-runs",
    title: "Balanced Bracket Runs",
    topic: "Stacks",
    difficulty: "Easy",
    status: "solved",
    estimatedMinutes: 10,
    summary: "Validate that every bracket closes in the right order.",
    statement: [
      "Given a string `s` containing only the characters `()[]{}`, return `True` if every opening bracket is closed by the same type of bracket and brackets close in the correct order.",
    ],
    sampleTests: [
      { input: 's = "{[()]}()"', expected: "True" },
      { input: 's = "[(])"', expected: "False", explanation: "The ( is closed by ] before its own )." },
    ],
    constraints: ["1 ≤ len(s) ≤ 10⁴"],
    hints: ["Push openers onto a stack; each closer must match the top."],
    hiddenTestCount: 18,
    starterCode: `def is_balanced(s: str) -> bool:
    pass
`,
  },
  {
    slug: "next-warmer-reading",
    title: "Next Warmer Reading",
    topic: "Stacks",
    difficulty: "Medium",
    status: "attempted",
    estimatedMinutes: 20,
    summary: "For each day, count the days until a warmer temperature.",
    statement: [
      "Given daily temperatures `temps`, return a list `wait` where `wait[i]` is the number of days after day `i` until a strictly warmer temperature.",
      "If no warmer day follows, `wait[i]` is `0`.",
    ],
    sampleTests: [
      { input: "temps = [30, 32, 31, 29, 35]", expected: "[1, 3, 2, 1, 0]" },
      { input: "temps = [50, 40, 30]", expected: "[0, 0, 0]" },
    ],
    constraints: ["1 ≤ len(temps) ≤ 10⁵", "-50 ≤ temps[i] ≤ 60"],
    hints: ["A stack of unresolved day indices with decreasing temperatures resolves each day exactly once."],
    hiddenTestCount: 26,
    starterCode: `from typing import List


def days_until_warmer(temps: List[int]) -> List[int]:
    pass
`,
  },
  {
    slug: "rotated-checkpoint-search",
    title: "Rotated Checkpoint Search",
    topic: "Binary Search",
    difficulty: "Medium",
    status: "todo",
    estimatedMinutes: 20,
    summary:
      "A sorted list of race checkpoints was rotated at an unknown pivot. Find a target checkpoint in logarithmic time.",
    statement: [
      "`checkpoints` holds distinct integers that were sorted ascending and then rotated at an unknown pivot, so `[5, 12, 31, 40, 55, 70]` might become `[40, 55, 70, 5, 12, 31]`.",
      "Return the index of `target` in `checkpoints`, or `-1` if it is absent. Your solution should run in O(log n) time.",
    ],
    sampleTests: [
      { input: "checkpoints = [40, 55, 70, 5, 12, 31], target = 12", expected: "4" },
      { input: "checkpoints = [40, 55, 70, 5, 12, 31], target = 60", expected: "-1" },
    ],
    constraints: ["1 ≤ len(checkpoints) ≤ 5000", "All values are distinct.", "-10⁴ ≤ checkpoints[i], target ≤ 10⁴"],
    hints: ["At every midpoint, at least one half is sorted.", "Check whether the target lies inside the sorted half."],
    hiddenTestCount: 28,
    starterCode: `from typing import List


def find_checkpoint(checkpoints: List[int], target: int) -> int:
    pass
`,
  },
  {
    slug: "minimum-shipping-capacity",
    title: "Minimum Shipping Capacity",
    topic: "Binary Search",
    difficulty: "Medium",
    status: "todo",
    estimatedMinutes: 25,
    summary: "Find the smallest truck capacity that ships every crate on time.",
    statement: [
      "Crates must ship in the given order. Each day the truck loads consecutive crates from `weights` without exceeding its capacity.",
      "Return the minimum capacity that ships every crate within `days` days.",
    ],
    sampleTests: [
      {
        input: "weights = [4, 1, 3, 2, 5, 1], days = 3",
        expected: "6",
        explanation: "Capacity 6 ships [4, 1], [3, 2], [5, 1]. Capacity 5 needs 4 days.",
      },
      { input: "weights = [7, 2, 5], days = 1", expected: "14" },
    ],
    constraints: ["1 ≤ days ≤ len(weights) ≤ 5 × 10⁴", "1 ≤ weights[i] ≤ 500"],
    hints: ["The answer lies between max(weights) and sum(weights).", "Binary search on capacity with a greedy day counter."],
    hiddenTestCount: 30,
    starterCode: `from typing import List


def min_capacity(weights: List[int], days: int) -> int:
    pass
`,
  },
  {
    slug: "tree-level-averages",
    title: "Tree Level Averages",
    topic: "Trees",
    difficulty: "Easy",
    status: "solved",
    estimatedMinutes: 15,
    summary: "Average the node values on each level of a binary tree.",
    statement: [
      "Given the `root` of a binary tree, return a list with the average value of the nodes on each level, from top to bottom.",
      "Inputs below are shown in level order with `None` for missing children; your function receives the root `TreeNode`.",
    ],
    sampleTests: [
      { input: "root = [6, 2, 10, None, 4, 8, 12]", expected: "[6.0, 6.0, 8.0]" },
      { input: "root = [1]", expected: "[1.0]" },
    ],
    constraints: ["1 ≤ number of nodes ≤ 10⁴", "-2³¹ ≤ node.val ≤ 2³¹ − 1"],
    hints: ["Breadth-first search processes one level at a time."],
    hiddenTestCount: 20,
    starterCode: `from typing import List, Optional


${TREE_NODE}


def level_averages(root: Optional[TreeNode]) -> List[float]:
    pass
`,
  },
  {
    slug: "lowest-shared-ancestor-bst",
    title: "Lowest Shared Ancestor (BST)",
    topic: "Trees",
    difficulty: "Medium",
    status: "todo",
    estimatedMinutes: 20,
    summary: "Find the deepest node above two values in a binary search tree.",
    statement: [
      "Given the `root` of a binary search tree and two distinct values `p` and `q` that both exist in it, return the value of the lowest node that has both `p` and `q` as descendants.",
      "A node counts as a descendant of itself.",
    ],
    sampleTests: [
      { input: "root = [20, 10, 30, 5, 15, 25, 40], p = 5, q = 15", expected: "10" },
      { input: "root = [20, 10, 30, 5, 15, 25, 40], p = 15, q = 25", expected: "20" },
    ],
    constraints: ["2 ≤ number of nodes ≤ 10⁵", "All values are unique.", "p ≠ q and both exist in the tree."],
    hints: ["If both values are smaller than the node, the answer is in the left subtree."],
    hiddenTestCount: 22,
    starterCode: `from typing import Optional


${TREE_NODE}


def lowest_shared_ancestor(root: Optional[TreeNode], p: int, q: int) -> int:
    pass
`,
  },
  {
    slug: "island-patrol-count",
    title: "Island Patrol Count",
    topic: "Graphs",
    difficulty: "Medium",
    status: "attempted",
    estimatedMinutes: 25,
    summary: "Count the separate islands on a patrol map.",
    statement: [
      'A patrol map `grid` is a list of equal-length strings where `"1"` is land and `"0"` is water.',
      "Land cells connect horizontally or vertically (not diagonally). Return the number of separate islands.",
    ],
    sampleTests: [
      { input: 'grid = ["1100", "0101", "1001", "0010"]', expected: "4" },
      { input: 'grid = ["00", "00"]', expected: "0" },
    ],
    constraints: ["1 ≤ rows, cols ≤ 300", 'Each cell is "0" or "1".'],
    hints: ["Every unvisited land cell starts a new island; flood-fill it with BFS or DFS."],
    hiddenTestCount: 26,
    starterCode: `from typing import List


def count_islands(grid: List[str]) -> int:
    pass
`,
  },
  {
    slug: "course-unlock-order",
    title: "Course Unlock Order",
    topic: "Graphs",
    difficulty: "Hard",
    status: "todo",
    estimatedMinutes: 35,
    summary: "Order training modules so every prerequisite comes first.",
    statement: [
      "There are `n` training modules labelled `0` to `n - 1`. Each pair `[a, b]` in `prereqs` means module `b` must be completed before module `a`.",
      "Return an order that completes every module. When several modules are available, always take the smallest label next. If no order exists, return an empty list.",
    ],
    sampleTests: [
      { input: "n = 5, prereqs = [[2, 0], [2, 1], [4, 2], [3, 1]]", expected: "[0, 1, 2, 3, 4]" },
      { input: "n = 2, prereqs = [[0, 1], [1, 0]]", expected: "[]", explanation: "The two modules depend on each other." },
    ],
    constraints: ["1 ≤ n ≤ 2000", "0 ≤ len(prereqs) ≤ 5000", "0 ≤ a, b < n"],
    hints: ["Track in-degrees.", "A min-heap of available modules enforces the smallest-label rule."],
    hiddenTestCount: 34,
    starterCode: `from typing import List


def unlock_order(n: int, prereqs: List[List[int]]) -> List[int]:
    pass
`,
  },
  {
    slug: "stair-sprint-ways",
    title: "Stair Sprint Ways",
    topic: "Dynamic Programming",
    difficulty: "Easy",
    status: "solved",
    estimatedMinutes: 10,
    summary: "Count the ways to climb stairs taking 1, 2, or 3 steps.",
    statement: ["You climb a staircase of `n` steps, taking 1, 2, or 3 steps at a time. Return the number of distinct ways to reach the top."],
    sampleTests: [
      { input: "n = 4", expected: "7" },
      { input: "n = 1", expected: "1" },
    ],
    constraints: ["1 ≤ n ≤ 35"],
    hints: ["ways(n) = ways(n − 1) + ways(n − 2) + ways(n − 3)."],
    hiddenTestCount: 16,
    starterCode: `def stair_ways(n: int) -> int:
    pass
`,
  },
  {
    slug: "fewest-tokens",
    title: "Fewest Tokens",
    topic: "Dynamic Programming",
    difficulty: "Medium",
    status: "attempted",
    estimatedMinutes: 25,
    summary: "Pay an exact amount with the fewest arcade tokens.",
    statement: [
      "Given token values `tokens` (unlimited supply of each) and an `amount`, return the fewest tokens needed to make exactly `amount`.",
      "Return `-1` if it cannot be done.",
    ],
    sampleTests: [
      { input: "tokens = [1, 4, 6], amount = 8", expected: "2", explanation: "4 + 4. Greedy 6 + 1 + 1 uses three." },
      { input: "tokens = [5], amount = 3", expected: "-1" },
    ],
    constraints: ["1 ≤ len(tokens) ≤ 12", "1 ≤ tokens[i] ≤ 2³¹ − 1", "0 ≤ amount ≤ 10⁴"],
    hints: ["Build best[x] for every x from 0 to amount."],
    hiddenTestCount: 28,
    starterCode: `from typing import List


def fewest_tokens(tokens: List[int], amount: int) -> int:
    pass
`,
  },
  {
    slug: "handle-edit-distance",
    title: "Handle Edit Distance",
    topic: "Dynamic Programming",
    difficulty: "Hard",
    status: "todo",
    estimatedMinutes: 35,
    summary: "Minimum single-character edits to turn one handle into another.",
    statement: [
      "Given two strings `source` and `target`, return the minimum number of operations to convert `source` into `target`.",
      "Allowed operations: insert a character, delete a character, or replace a character.",
    ],
    sampleTests: [
      { input: 'source = "stack", target = "track"', expected: "2", explanation: "Replace s → t and t → r." },
      { input: 'source = "loop", target = "pool"', expected: "2" },
    ],
    constraints: ["0 ≤ len(source), len(target) ≤ 500", "Both strings contain lowercase English letters."],
    hints: ["dp[i][j] = edits to turn the first i chars of source into the first j chars of target."],
    hiddenTestCount: 36,
    starterCode: `def edit_distance(source: str, target: str) -> int:
    pass
`,
  },
];

export const TOPICS: readonly Topic[] = [
  "Arrays",
  "Hash Maps",
  "Two Pointers",
  "Sliding Window",
  "Stacks",
  "Binary Search",
  "Trees",
  "Graphs",
  "Dynamic Programming",
];

export const DIFFICULTIES: readonly Difficulty[] = ["Easy", "Medium", "Hard"];

export const FEATURED_PROBLEM_SLUG = "rotated-checkpoint-search";

export function getProblem(slug: string): Problem | undefined {
  return PROBLEMS.find((problem) => problem.slug === slug);
}

export function getAdjacentProblems(slug: string): { previous?: ProblemSummary; next?: ProblemSummary } {
  const index = PROBLEMS.findIndex((problem) => problem.slug === slug);
  return {
    previous: index > 0 ? toSummary(PROBLEMS[index - 1]) : undefined,
    next: index >= 0 && index < PROBLEMS.length - 1 ? toSummary(PROBLEMS[index + 1]) : undefined,
  };
}

export function toSummary(problem: Problem): ProblemSummary {
  const { slug, title, topic, difficulty, status, estimatedMinutes, summary } = problem;
  return { slug, title, topic, difficulty, status, estimatedMinutes, summary };
}
