import { z } from "zod";
import { DIFFICULTIES, TOPICS } from "@/data/problems";
import type { Difficulty, Topic } from "@/types";

export const problemSlugSchema = z.string().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const problemListQuerySchema = z.strictObject({
  topic: z.enum(TOPICS as unknown as [Topic, ...Topic[]]).optional(),
  difficulty: z.enum(DIFFICULTIES as unknown as [Difficulty, ...Difficulty[]]).optional(),
  q: z.string().trim().max(64, "Use 64 characters or fewer.").optional(),
  limit: z.coerce.number().int().min(1).max(50).default(50),
  cursor: z.string().regex(/^[A-Za-z0-9_-]{1,32}$/, "Invalid cursor.").optional(),
});

export type ProblemListQuery = z.infer<typeof problemListQuerySchema>;

export function encodeCursor(ordinal: number): string {
  return Buffer.from(`o:${ordinal}`).toString("base64url");
}

export function decodeCursor(cursor: string): number | null {
  const match = /^o:(\d{1,9})$/.exec(Buffer.from(cursor, "base64url").toString());
  return match ? Number(match[1]) : null;
}
