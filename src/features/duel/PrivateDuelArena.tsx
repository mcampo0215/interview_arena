"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Swords, Users } from "lucide-react";
import { parseInviteCode } from "@/lib/invites";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useMe } from "@/hooks/useMe";
import { duelRequest, usePrivateDuel } from "@/hooks/usePrivateDuel";
import type { Difficulty } from "@/types";
import { DuelLobby } from "./DuelLobby";
import { DemoDuelArena } from "./DemoDuelArena";
import { RankedSearch } from "./RankedSearch";
import { PrivateRoomView } from "./PrivateRoomView";

export function PrivateDuelArena() {
  const { me, status } = useMe();
  const userId = status === "ready" ? me?.id ?? null : null;
  const room = usePrivateDuel(userId);
  const [demo, setDemo] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("Easy");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const queueRef = useRef<HTMLButtonElement>(null);
  const createKey = useRef<string | null>(null);
  useEffect(() => {
    const invite = new URLSearchParams(window.location.search).get("invite");
    if (invite) Promise.resolve().then(() => setCode(invite));
  }, []);
  async function action(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true); room.setError(""); setMessage("");
    try { await work(); } catch (e) { room.setError(e instanceof Error ? e.message : "Room request failed."); }
    finally { setBusy(false); }
  }
  async function create() {
    createKey.current ??= crypto.randomUUID();
    const result = await duelRequest<{ id: string }>("rooms", { difficulty, idempotencyKey: createKey.current });
    createKey.current = null; room.enter(result.id);
  }
  const notice = room.error ? <p role="alert" className="rounded-2xl border-2 border-ink/30 bg-surface p-4 text-sm text-ink">{room.error}</p> : null;
  if (demo) return <><div className="mx-auto max-w-7xl px-4 pt-6"><Button variant="secondary" onClick={() => setDemo(false)}>Back to private duels</Button></div><DemoDuelArena /></>;
  if (room.data) return <>{notice}<p role="status" className="mx-auto w-full max-w-7xl px-4 text-sm">{message}</p><PrivateRoomView key={room.data.id} data={room.data} live={room.live} busy={busy}
    onForfeit={() => void action(async () => { await duelRequest(room.id + "/forfeit", {}); room.enter(room.id!); })}
    onCopy={(value) => void action(async () => { try { await navigator.clipboard.writeText(value); } catch { throw new Error("Could not copy automatically. Select the invite code and press Ctrl+C."); } setMessage("Invite code copied."); })}
    onLobby={room.leave} onRematch={room.data.kind==="ranked" ? room.leave : () => void action(create)} /></>;
  if (room.id) return <div className="mx-auto max-w-xl space-y-4 p-8"><p role="status">Loading your room…</p>{notice}<Button onClick={room.leave}>Return to lobby</Button></div>;
  const friendPanel = <Card as="section" tone="dark" className="flex flex-col gap-5">
    <h2 className="flex items-center gap-2 font-display text-2xl uppercase"><Users aria-hidden="true" className="size-6" />Play a friend</h2>
    <p className="text-sm text-paper/70">Share a code and race to solve the same problem. Friend matches do not affect your rating.</p>
    {userId ? <>
      <Button variant="accent" disabled={busy} onClick={() => void action(create)}><Swords aria-hidden="true" className="size-4" />Create private room · {difficulty}</Button>
      <form onSubmit={(e) => { e.preventDefault(); void action(async () => { const invite = parseInviteCode(code); if (!invite) throw new Error("Paste a valid invite code or an existing invite link."); const result = await duelRequest<{ id: string }>("rooms/" + invite + "/join", {}); room.enter(result.id); }); }} className="space-y-3">
        <label className="block text-sm font-bold">Invite code<input value={code} onChange={(e) => setCode(e.target.value)} required autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="private-invite-help" className="mt-2 w-full rounded-xl border border-paper/30 bg-editor p-3 font-mono text-sm text-paper" /></label>
        <p id="private-invite-help" className="text-xs text-paper/70">Paste an invite code or link.</p>
        <Button variant="inverse" type="submit" disabled={busy}>Join private room</Button>
      </form>
    </> : <Link className="self-start rounded-full bg-lime px-5 py-3 font-bold text-on-lime" href={"/sign-in?next=" + encodeURIComponent("/duel" + (code ? "?invite=" + code : ""))}>{status === "loading" ? "Checking session…" : "Sign in to play"}</Link>}
    <p className="text-xs text-paper/60">For now, both accounts must play on this computer. Use a separate browser profile for your friend.</p>
  </Card>;
  return <>{notice ? <div className="mx-auto max-w-7xl px-4 pt-4">{notice}</div> : null}<DuelLobby difficulty={difficulty} onDifficulty={(d) => { setDifficulty(d); createKey.current = null; }} onQueue={() => setDemo(true)} queueButtonRef={queueRef} friendPanel={friendPanel}
    rankedPanel={<RankedSearch key={userId??"signed-out"} userId={userId} difficulty={difficulty} onMatch={room.enter} onDemo={()=>setDemo(true)} />}
    playerPanel={me?<Card><p className="font-mono text-xs uppercase">Your account</p><p className="font-display text-2xl">@{me.handle}</p><p>{me.tier} · {me.rating} rating</p></Card>:undefined} /></>;
}
