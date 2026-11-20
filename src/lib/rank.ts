import type { RankTier } from "@/types";

export const TIER_FLOORS: readonly { tier: RankTier; min: number }[] = [
  { tier: "Platinum", min: 1700 },
  { tier: "Gold", min: 1500 },
  { tier: "Silver", min: 1300 },
  { tier: "Bronze", min: 0 },
];

export function tierFor(rating: number): RankTier {
  return TIER_FLOORS.find((floor) => rating >= floor.min)!.tier;
}
