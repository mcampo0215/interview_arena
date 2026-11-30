import "server-only";
import type { UpdateMeInput } from "@/lib/validation/profile";
import { tierFor, INITIAL_RATING } from "@/lib/rank";
import { prisma } from "@/server/db/client";
import type { MeDTO } from "@/types/api";

// Every function takes the authenticated user's id from the session; callers never pass client-supplied ids.

async function loadMe(userId: string): Promise<MeDTO | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, handle: true, email: true, name: true, createdAt: true, profile: true },
  });
  if (!user) return null;
  // Profiles are normally created at sign-up; create defaults if that hook ever failed.
  const profile =
    user.profile ?? (await prisma.profile.upsert({ where: { userId }, create: { userId, rating: INITIAL_RATING }, update: {} }));
  return {
    id: user.id,
    handle: user.handle,
    email: user.email,
    displayName: user.name,
    avatarColor: profile.avatarColor,
    showRating: profile.showRating,
    rating: profile.rating,
    tier: tierFor(profile.rating),
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getMe(userId: string): Promise<MeDTO | null> {
  return loadMe(userId);
}

export async function updateMe(userId: string, input: UpdateMeInput): Promise<MeDTO | null> {
  await prisma.$transaction(async (tx) => {
    if (input.displayName !== undefined) {
      await tx.user.update({ where: { id: userId }, data: { name: input.displayName } });
    }
    if (input.avatarColor !== undefined || input.showRating !== undefined) {
      const data = {
        ...(input.avatarColor !== undefined ? { avatarColor: input.avatarColor } : {}),
        ...(input.showRating !== undefined ? { showRating: input.showRating } : {}),
      };
      await tx.profile.upsert({ where: { userId }, create: { userId, rating: INITIAL_RATING, ...data }, update: data });
    }
  });
  return loadMe(userId);
}
