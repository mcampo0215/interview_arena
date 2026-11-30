import { z } from "zod";
import { RANK_TIERS } from "@/lib/rank";
import type { Difficulty, RankTier } from "@/types";
export const queueSchema = z.strictObject({ difficulty: z.enum(["Easy","Medium","Hard"]), idempotencyKey: z.uuid() });
export const pageSchema = z.strictObject({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(2048).optional() });
export const rankingsSchema = pageSchema.extend({
  q: z.string().trim().max(64).default(""), tier: z.enum(["all", ...RANK_TIERS]).default("all"),
  sort: z.enum(["rating","wins","streak","winrate"]).default("rating"),
});
export type RankingsInput = z.infer<typeof rankingsSchema>;
export interface QueueDTO { id: string; state: string; difficulty: Difficulty; duelId: string | null; serverTime: string }
export interface RankingRow { handle: string; rating: number; wins: number; losses: number; draws: number; streak: number; rank: number; tier: RankTier; isYou: boolean }
export interface RankingsDTO { items: RankingRow[]; nextCursor: string | null; total: number }
export interface MatchDTO {
  id: string; kind: string; outcome: "Win"|"Loss"|"Draw"|"Cancelled"; opponent: string; problemSlug: string;
  problemTitle: string; finishedAt: string; durationSec: number; ratingDelta: number;
}
export interface MatchesDTO { items: MatchDTO[]; nextCursor: string | null }
export interface RatingHistoryDTO { items: { id: number; before: number; after: number; delta: number; outcome: string; at: string }[]; nextCursor: string | null }
export interface AchievementDTO { id: string; title: string; description: string; unlocked: boolean; earnedAt: string | null }
