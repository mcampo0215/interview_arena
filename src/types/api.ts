import type { AvatarColor } from "@/lib/validation/profile";
import type { RankTier } from "@/types";

// Versioned transport types for /api/v1. Kept separate from database models and UI mock types.

export type ApiErrorCode =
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
