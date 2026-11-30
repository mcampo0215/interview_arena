import type { RankFamily, RankTier } from "@/types";
export const RANK_TIERS = ["Bronze 1", "Bronze 2", "Bronze 3", "Silver 1", "Silver 2", "Silver 3", "Gold 1", "Gold 2", "Gold 3", "Platinum 1", "Platinum 2", "Platinum 3", "Sapphire 1", "Sapphire 2", "Sapphire 3", "Obsidian 1", "Obsidian 2", "Obsidian 3", "Zenith 1", "Zenith 2", "Zenith 3"] as const satisfies readonly RankTier[];
export const INITIAL_RATING = 0;
export const GOLD_RATING = 600;
export const PLATINUM_RATING = 900;
export const TIER_FLOORS: readonly { tier: RankTier; min: number }[] =
  RANK_TIERS.map((tier, index) => ({ tier, min: index * 100 })).reverse();
export function tierFor(rating: number): RankTier {
  return TIER_FLOORS.find(floor => rating >= floor.min)?.tier ?? "Bronze 1";
}
export function familyFor(tier: RankTier): RankFamily { return tier.split(" ")[0] as RankFamily; }
export function tierBounds(tier: RankTier | "all"): readonly [number, number] {
  if (tier === "all") return [0, 2147483647];
  const floor = TIER_FLOORS.find(floor => floor.tier === tier)!;
  return [floor.min, tier === "Zenith 3" ? 2147483647 : floor.min + 99];
}
