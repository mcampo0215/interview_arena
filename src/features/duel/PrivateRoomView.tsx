"use client";
import Link from "next/link";
import { matchReasonLabel } from "@/lib/match-labels";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Copy, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { DuelDTO } from "@/lib/validation/duel";
import { Workspace } from "@/features/practice/Workspace";
import { ProblemDescription } from "@/features/practice/ProblemDescription";
function Clock({ room }: { room: DuelDTO }) {
  const [clock, setClock] = useState<{ server: string; now: number } | null>(null);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => setClock({ server: room.serverTime, now: Date.parse(room.serverTime) + performance.now() - start }), 250);
    return () => clearInterval(timer);
  }, [room.serverTime]);
  const target = room.state === "countdown" ? room.startsAt : room.deadlineAt;
  const now = clock?.server === room.serverTime ? clock.now : Date.parse(room.serverTime);
  const seconds = Math.max(0, Math.ceil(((target ? Date.parse(target) : now) - now) / 1000));
  return <span className="font-mono text-2xl font-bold tabular-nums" aria-label={room.state === "countdown" ? "Countdown" : "Time remaining"}>
    {room.state === "countdown" ? seconds : Math.floor(seconds / 60).toString().padStart(2, "0") + ":" + (seconds % 60).toString().padStart(2, "0")}
  </span>;
}
export function PrivateRoomView({ data, live, busy, onForfeit, onCopy, onLobby, onRematch }: {
  data: DuelDTO; live: boolean; busy: boolean; onForfeit: () => void; onCopy: (value: string) => void;
  onLobby: () => void; onRematch: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (confirming) cancelRef.current?.focus(); }, [confirming]);
  const you = data.participants.find((p) => p.isYou);
  const other = data.participants.find((p) => !p.isYou);
  const beforeStart = data.kind==="private" && (data.state === "waiting" || data.state === "countdown");
  if (data.state === "completed" || data.state === "cancelled") return <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl space-y-6 px-4 py-16 text-center">
    <p className="font-mono text-xs uppercase tracking-widest">{data.kind==="ranked"?"Ranked":data.kind==="tournament"?"Tournament · Unranked":"Private · Unranked"} · Saved result</p>
    <h1 className="font-display text-5xl uppercase">{data.state === "cancelled" ? "Duel cancelled" : !data.winnerId ? "Draw" : data.winnerId === you?.userId ? "You win" : "Opponent wins"}</h1>
    <p className="text-muted">{matchReasonLabel(data.reason)}. {data.kind==="ranked"&&data.state==="completed" ? `Rating ${data.ratingAfter} (${data.ratingDelta>0?"+":""}${data.ratingDelta})` : "Ratings unchanged."}</p>
    <p>{you?.displayName} vs {other?.displayName ?? "Waiting for a friend"}</p>
    {data.problem ? <p>{data.problem.title}</p> : null}
    <p className="text-sm text-muted">Find this result in your match history or bookmark this page.</p>
    <div className="flex flex-wrap justify-center gap-3">{data.tournamentId ? <Link href={"/tournaments?event="+encodeURIComponent(data.tournamentId)} className="rounded-full bg-lime px-5 py-2 font-bold text-on-lime">Back to tournament</Link> : <Button disabled={busy} onClick={onRematch}>{data.kind==="ranked"?"Play again":"Create rematch room"}</Button>}<Button variant="secondary" onClick={onLobby}>Back to lobby</Button></div>
  </motion.section>;
  const invite = data.inviteCode ?? "";
  return <div className="flex flex-col">
    <div className="theme-light border-b border-editor-line bg-editor px-4 py-4 text-paper">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div><p className="font-mono text-[11px] uppercase tracking-widest text-lime">{data.kind==="ranked"?"Ranked duel":data.kind==="tournament"?"Tournament match · Unranked":"Private duel · Unranked"}</p>
          <p className="font-bold">{you?.displayName} <span className="px-2 text-paper/50">VS</span> {other?.displayName ?? "Waiting for friend"}</p>
          <p className="text-xs text-paper/60">{other ? other.connected ? "Opponent connected" : "Opponent disconnected · 60-second grace; clock continues" : "Invite expires in 10 minutes"}</p></div>
        <div className="flex items-center gap-3">{data.state !== "waiting" ? <Clock room={data} /> : null}
          <span className="flex items-center gap-1 text-xs text-paper/60">{live ? <Wifi className="size-4" /> : <WifiOff className="size-4" />}{live ? "Live" : "Reconnecting · clock continues"}</span>
          <Button variant="inverse" onClick={() => setConfirming(true)}>{beforeStart ? "Cancel room" : "Forfeit"}</Button>
        </div>
      </div>
    </div>
    {confirming ? <div role="alertdialog" aria-label="Confirm leaving duel" className="flex flex-wrap items-center justify-center gap-4 bg-lime p-4 text-on-lime" onKeyDown={(e) => { if (e.key === "Escape") setConfirming(false); }}>
      <p>{beforeStart ? "Cancel this room?" : "Forfeit this duel? Your opponent will win."}</p>
      <Button ref={cancelRef} variant="secondary" onClick={() => setConfirming(false)}>Keep playing</Button><Button disabled={busy} onClick={() => { onForfeit(); setConfirming(false); }}>Confirm</Button>
    </div> : null}
    {data.state === "waiting" ? <section className="mx-auto w-full max-w-2xl space-y-5 px-4 py-16">
      <h1 className="font-display text-4xl uppercase">Invite your friend</h1>
      <p>Ask your friend to paste this code under Play a friend. Use another browser profile on this computer.</p>
      <label className="block text-sm font-bold">Invite code<input readOnly value={invite} onFocus={(event) => event.currentTarget.select()} className="mt-2 w-full rounded-xl border-2 border-ink/20 bg-surface p-3 font-mono text-xs" /></label>
      <Button onClick={() => onCopy(invite)}><Copy className="size-4" />Copy invite code</Button>
      <p className="text-sm text-muted">You both see the problem when the countdown ends. The first correct submission wins; submissions received at the same time draw. Sample runs do not count as submissions.</p>
    </section> : data.state === "countdown" ? <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 px-4 py-20 text-center">
      <p className="font-mono text-sm uppercase tracking-widest">Match found · {data.difficulty}</p><h1 className="font-display text-5xl uppercase">{you?.displayName} vs {other?.displayName}</h1>
      <p>The problem opens for both players when the countdown ends.</p><Clock room={data} />
    </motion.section> : data.problem ? <>
      {data.state === "judging_pending" ? <p role="status" className="bg-lime p-3 text-center text-sm font-bold text-on-lime">Time is up. Waiting for on-time submissions to finish judging.</p> : null}
      <Workspace key={data.id} duelId={data.id} enabled={data.state === "active"} slug={data.problem.slug} title={data.problem.title} starterCode={data.problem.starterCode}
        sampleTests={data.problem.sampleTests} hiddenTestCount={data.problem.hiddenTestCount} description={<ProblemDescription problem={data.problem} context="duel" />} />
    </> : <p role="status" className="p-8">Loading your match…</p>}
    <section aria-label="Duel activity" className="border-t border-line bg-surface p-4"><h2 className="mb-2 font-mono text-xs font-bold uppercase">Live activity</h2>
      <ol className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">{data.events.slice(-8).map((e) => <li key={e.sequence}>{e.actorId ? data.participants.find((p) => p.userId === e.actorId)?.handle + ": " : ""}{e.kind.replaceAll("_", " ")}</li>)}</ol>
    </section>
  </div>;
}
