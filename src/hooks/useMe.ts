"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { UpdateMeInput } from "@/lib/validation/profile";
import type { ApiErrorBody, MeDTO } from "@/types/api";

export type MeStatus = "loading" | "signed-out" | "ready" | "error";

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    const detail = body.error.details?.[0]?.message;
    return detail ?? body.error.message;
  } catch {
    return "Something went wrong. Try again.";
  }
}

async function fetchMe(): Promise<{ me: MeDTO | null; error: string | null }> {
  try {
    const response = await fetch("/api/v1/me", { cache: "no-store" });
    if (response.status === 401) return { me: null, error: null };
    if (!response.ok) return { me: null, error: await readError(response) };
    return { me: (await response.json()) as MeDTO, error: null };
  } catch {
    return { me: null, error: "Could not reach the server." };
  }
}

/** The signed-in user's own profile from /api/v1/me, keyed off the Better Auth session. */
export function useMe() {
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; me: MeDTO | null; error: string | null } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchMe().then((result) => {
      if (!cancelled) setLoaded({ userId, ...result });
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const save = useCallback(
    async (input: UpdateMeInput): Promise<string | null> => {
      try {
        const response = await fetch("/api/v1/me", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!response.ok) return await readError(response);
        const me = (await response.json()) as MeDTO;
        setLoaded({ userId: me.id, me, error: null });
        return null;
      } catch {
        return "Could not reach the server.";
      }
    },
    [],
  );

  const current = loaded && loaded.userId === userId ? loaded : null;
  const status: MeStatus = session.isPending
    ? "loading"
    : !userId
      ? "signed-out"
      : !current
        ? "loading"
        : current.error
          ? "error"
          : current.me
            ? "ready"
            : "signed-out";

  return { status, me: current?.me ?? null, error: current?.error ?? null, save };
}
