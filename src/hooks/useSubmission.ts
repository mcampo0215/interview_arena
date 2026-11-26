"use client";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import type { SubmissionDTO } from "@/lib/validation/submission";
import { refreshProgress } from "./useProgress";
export type JudgeConsoleState =
  | { kind: "idle" }
  | { kind: "pending"; id?: string; action: "run" | "submit"; status: "queued" | "running" }
  | { kind: "result"; result: SubmissionDTO }
  | { kind: "error"; message: string; retryable?: boolean };
async function errorText(response: Response) {
  try { return (await response.json()).error?.message ?? "The request failed."; }
  catch { return "The request failed."; }
}
export function useSubmission(slug: string, duelId?: string) {
  const session = authClient.useSession();
  const userId = session.data?.user.id ?? null;
  const [loaded, setLoaded] = useState<{ owner: string | null; state: JudgeConsoleState }>({ owner: null, state: { kind: "idle" } });
  const lastRequest = useRef<{ owner: string; body: { slug: string; language: "python"; code: string; mode: "run" | "submit"; idempotencyKey: string; duelId?: string } } | null>(null);
  const sending = useRef(false);
  const state = loaded.owner === userId ? loaded.state : { kind: "idle" } as const;
  async function send(body: NonNullable<typeof lastRequest.current>["body"], owner: string) {
    if (sending.current) return;
    sending.current = true;
    setLoaded({ owner, state: { kind: "pending", action: body.mode, status: "queued" } });
    try {
      const response = await fetch("/api/v1/submissions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error(await errorText(response));
      const result = await response.json() as { id: string; status: string };
      setLoaded({ owner, state: { kind: "pending", id: result.id, action: body.mode, status: result.status === "running" ? "running" : "queued" } });
    } catch (error) {
      setLoaded({ owner, state: { kind: "error", retryable: true, message: error instanceof Error ? error.message : "Could not reach the judge." } });
    } finally { sending.current = false; }
  }
  const pendingId = state.kind === "pending" ? state.id : undefined;
  useEffect(() => {
    if (!pendingId || !userId) return;
    const owner = userId;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 1000;
    async function poll() {
      if (cancelled) return;
      if (document.hidden) { timer = setTimeout(poll, delay); return; }
      try {
        const response = await fetch("/api/v1/submissions/" + pendingId, { cache: "no-store" });
        if (!response.ok) throw new Error(await errorText(response));
        const result = await response.json() as SubmissionDTO;
        if (cancelled) return;
        if (result.status === "done") {
          setLoaded({ owner: userId, state: { kind: "result", result } });
          if (result.mode === "submit" && result.verdict !== "internal_error") refreshProgress(owner);
          return;
        }
        setLoaded({ owner: userId, state: { kind: "pending", id: result.id, action: result.mode, status: result.status } });
      } catch (error) {
        if (!cancelled) setLoaded({ owner: userId, state: { kind: "error", retryable: true, message: error instanceof Error ? error.message : "Could not fetch the result. Retry safely to recover it." } });
        return;
      }
      delay = Math.min(3000, delay + 250);
      timer = setTimeout(poll, delay);
    }
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [pendingId, userId]);
  return {
    state,
    authPending: session.isPending,
    submit(mode: "run" | "submit", code: string) {
      if (!userId) { setLoaded({ owner: null, state: { kind: "error", message: "Sign in to run or submit code." } }); return; }
      const body = { slug, language: "python" as const, code, mode, idempotencyKey: crypto.randomUUID(), ...(duelId ? { duelId } : {}) };
      lastRequest.current = { owner: userId, body };
      void send(body, userId);
    },
    retry() {
      const last = lastRequest.current;
      if (last && last.owner === userId) void send(last.body, last.owner);
    },
    clear() { setLoaded({ owner: userId, state: { kind: "idle" } }); },
  };
}
