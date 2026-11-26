import { z } from "zod";
export const submissionSchema = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
  language: z.literal("python"),
  code: z.string().min(1).max(32768).refine((value) => !value.includes("\0") && new TextDecoder().decode(new TextEncoder().encode(value)) === value, "Source must be valid text without NUL characters.").refine((value) => new TextEncoder().encode(value).length <= 32768, "Source exceeds 32 KiB."),
  mode: z.enum(["run", "submit"]),
  idempotencyKey: z.uuid(),
  duelId: z.uuid().optional(),
});
export type SubmissionInput = z.infer<typeof submissionSchema>;
export const VERDICTS = ["accepted", "wrong_answer", "time_limit", "memory_limit", "runtime_error", "compile_error", "internal_error"] as const;
export type Verdict = typeof VERDICTS[number];
export interface SampleResult {
  ordinal: number;
  outcome: string;
  actual: string | null;
  diagnostic: string | null;
  stdout: string | null;
  stderr: string | null;
}
export interface SubmissionDTO {
  id: string;
  mode: "run" | "submit";
  status: "queued" | "running" | "done";
  verdict: Verdict | null;
  receivedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  samples: SampleResult[];
}
