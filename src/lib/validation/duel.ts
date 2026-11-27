import { z } from "zod";
import type { Difficulty, Problem } from "@/types";
export const roomSchema = z.strictObject({ difficulty: z.enum(["Easy", "Medium", "Hard"]), idempotencyKey: z.uuid() });
export const duelIdSchema = z.uuid();
export const inviteSchema = z.string().regex(/^[a-f0-9]{32}$/);
export const emptyDuelSchema = z.strictObject({});
export type RoomInput = z.infer<typeof roomSchema>;
export type DuelState = "waiting" | "countdown" | "active" | "judging_pending" | "completed" | "cancelled";
export interface DuelDTO {
  version: 1; kind: "private" | "ranked" | "tournament"; tournamentId: string | null; ratingDelta: number; ratingAfter: number | null; id: string; sequence: number; serverTime: string; state: DuelState; difficulty: Difficulty;
  inviteCode: string | null; expiresAt: string; startsAt: string | null; deadlineAt: string | null;
  winnerId: string | null; reason: string | null; problem: Problem | null;
  participants: { userId: string; handle: string; displayName: string; avatarColor: string; connected: boolean; isYou: boolean }[];
  events: { sequence: number; kind: string; actorId: string | null; at: string }[];
}
