import { z } from "zod";

// Shared by client forms and server handlers. Contains no secrets or server-only imports.

export const AVATAR_COLORS = ["lime", "ink", "amber", "sky"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

const RESERVED_HANDLES = new Set([
  "admin", "administrator", "api", "arena", "bot", "demo", "interviewarena", "me", "mod",
  "moderator", "null", "root", "support", "system", "undefined", "you",
]);

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Use 3–20 lowercase letters, numbers, or underscores.")
  .refine((handle) => !RESERVED_HANDLES.has(handle), "That handle is reserved.");

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a display name.")
  .max(24, "Use 24 characters or fewer.")
  .refine((name) => !/[\u0000-\u001f\u007f]/.test(name), "Remove control characters.");

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters.")
  .max(128, "Use 128 characters or fewer.");

export const signUpSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: passwordSchema,
  name: displayNameSchema,
  handle: handleSchema,
});

export const signInSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: z.string().min(1, "Enter your password.").max(128),
});

/** Only these fields are client-editable. Unknown keys (e.g. rating, userId, handle) are rejected. */
export const updateMeSchema = z
  .strictObject({
    displayName: displayNameSchema.optional(),
    avatarColor: z.enum(AVATAR_COLORS).optional(),
    showRating: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export type UpdateMeInput = z.infer<typeof updateMeSchema>;

/** Accepts only same-site relative paths, preventing open redirects after sign-in. */
export function safeRedirectPath(value: string | null | undefined, fallback = "/profile"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  return value;
}
