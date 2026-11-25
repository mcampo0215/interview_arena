"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { ProblemStatus } from "@/types";
import type { ProgressDTO, ProgressEntryDTO } from "@/types/api";

export type ProgressState = "loading" | "signed-out" | "ready" | "error";

type Loaded = { entries: Map<string, ProgressEntryDTO> } | { error: true };

// One request per user per page load, shared by every component that shows progress.
const requests = new Map<string, Promise<Loaded>>();

function loadProgress(userId: string): Promise<Loaded> {
  let request = requests.get(userId);
  if (!request) {
    request = fetch("/api/v1/me/progress", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const body = (await response.json()) as ProgressDTO;
        return { entries: new Map(body.items.map((item) => [item.slug, item])) };
      })
      .catch((): Loaded => {
        requests.delete(userId);
        return { error: true };
      });
    requests.set(userId, request);
  }
  return request;
}

export function refreshProgress(userId: string) {
  requests.delete(userId);
  window.dispatchEvent(new Event("arena-progress-updated"));
}

/** The signed-in user's per-problem progress from /api/v1/me/progress. */
export function useProgress() {
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ userId: string; result: Loaded } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    function refresh() {
      void loadProgress(userId!).then((result) => {
        if (!cancelled) setLoaded({ userId: userId!, result });
      });
    }
    refresh();
    window.addEventListener("arena-progress-updated", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("arena-progress-updated", refresh);
    };
  }, [userId]);

  const current = loaded && loaded.userId === userId ? loaded.result : null;
  const state: ProgressState = session.isPending
    ? "loading"
    : !userId
      ? "signed-out"
      : !current
        ? "loading"
        : "error" in current
          ? "error"
          : "ready";
  const entries = current && "entries" in current ? current.entries : null;

  return {
    state,
    statusOf: (slug: string): ProblemStatus => entries?.get(slug)?.status ?? "todo",
    solvedCount: entries ? [...entries.values()].filter((entry) => entry.status === "solved").length : 0,
  };
}
