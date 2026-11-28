"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { SkillsDTO } from "@/lib/validation/insights";

export function useSkills() {
  const session = authClient.useSession(), owner = session.data?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ owner: string; data: SkillsDTO | null; error: string } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!owner) return;
    let cancelled = false;
    void fetch("/api/v1/me/skills", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error(response.status === 429 ? "Too many refreshes. Try again in a minute." : "Could not load your judged attempts.");
      return response.json() as Promise<SkillsDTO>;
    }).then(data => { if (!cancelled) setLoaded({ owner, data, error: "" }); })
      .catch(() => { if (!cancelled) setLoaded({ owner, data: null, error: "Could not load your judged attempts. Retry shortly." }); });
    return () => { cancelled = true; };
  }, [owner, revision]);
  const current = loaded?.owner === owner ? loaded : null;
  return { data: current?.data ?? null, error: current?.error || (session.error ? "Could not check your session." : ""),
    loading: session.isPending || (!!owner && !current), signedIn: !!owner, refresh: () => setRevision(n => n + 1) };
}
