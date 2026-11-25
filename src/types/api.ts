import type { AvatarColor } from "@/lib/validation/profile";
import type { Problem, ProblemStatus, ProblemSummary, RankTier } from "@/types";

// Versioned transport types for /api/v1. Kept separate from database models and UI mock types.

export type ApiErrorCode =
  | "conflict"
  | "rate_limited"
  | "bad_request"
  | "unauthenticated"
  | "forbidden_origin"
  | "not_found"
  | "unsupported_media_type"
  | "payload_too_large"
  | "validation_failed"
  | "service_unavailable"
  | "internal_error";

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    requestId: string;
    details?: { path: string; message: string }[];
  };
}

/** The signed-in user's own profile. Only ever returned to that user. */
export interface MeDTO {
  id: string;
  handle: string;
  email: string;
  displayName: string;
  avatarColor: AvatarColor;
  showRating: boolean;
  rating: number;
  tier: RankTier;
  createdAt: string;
}

/** Public catalog page. Cursors are opaque. */
export interface ProblemListDTO {
  items: ProblemSummary[];
  nextCursor: string | null;
}

/** Public problem: statement, displayed samples, starter code, and only the count of hidden tests. */
export type ProblemDTO = Problem;

export interface ProgressEntryDTO {
  slug: string;
  status: Exclude<ProblemStatus, "todo">;
  attempts: number;
  solvedAt: string | null;
  updatedAt: string;
}

/** The caller's progress. Problems without an entry are "todo". */
export interface ProgressDTO {
  items: ProgressEntryDTO[];
}
