import { z } from "zod";
import type { Difficulty } from "@/types";
import type { Verdict } from "./submission";

export const skillsQuerySchema = z.strictObject({});
export interface TopicMetric {
  topic: string;
  attempts: number;
  accepted: number;
  attemptedProblems: number;
  solvedProblems: number;
  totalProblems: number;
  acceptanceRate: number | null;
  lastAttemptAt: string | null;
}
export interface SkillsDTO {
  generatedAt: string;
  totals: { attempts: number; accepted: number; solvedProblems: number; totalProblems: number };
  topics: TopicMetric[];
  recommendations: { slug: string; title: string; topic: string; difficulty: Difficulty; reason: string }[];
  recent: { id: string; slug: string; title: string; verdict: Exclude<Verdict, "internal_error">; at: string }[];
}
export interface HomeDTO {
  generatedAt: string;
  problemCount: number;
  topicCount: number;
  featured: { slug: string; title: string; summary: string; topic: string; difficulty: Difficulty; estimatedMinutes: number } | null;
  tournaments: { id: string; name: string; state: string; startsAt: string; difficulty: Difficulty }[];
}
