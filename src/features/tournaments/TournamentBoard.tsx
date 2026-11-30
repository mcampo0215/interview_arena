"use client";
import Link from "next/link";
import { matchReasonLabel, roundStateLabel } from "@/lib/match-labels";
import { CalendarClock,Check,Trophy,Users } from "lucide-react";
import { useRef } from "react";
import { LiveDot } from "@/components/motion/LiveDot";
import { Badge,DifficultyBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { useTournaments } from "@/hooks/useTournaments";
import { Bracket } from "./Bracket";
export function TournamentBoard(){
 const events=useTournaments(),bracketRef=useRef<HTMLElement>(null),active=events.active;
 const ownEntry=active?.players.find(p=>p.isYou),ownMatch=active?.matches.find(m=>m.state!=="completed"&&[m.aEntryId,m.bEntryId].includes(ownEntry?.id??""));
 function view(id:string){
  events.select(id);bracketRef.current?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});
 }
 return <div className="space-y-14">
  <p role="status" className="sr-only">{events.message}</p>
  <div className="flex flex-wrap items-center justify-between gap-4">
   <SegmentedControl label="Tournament view" value={events.filter} onChange={events.setFilter} options={[
    {value:"upcoming",label:"Upcoming & live"},{value:"completed",label:"Finished"},{value:"all",label:"All events"}]} />
   <Button variant="secondary" disabled={events.busy} onClick={events.refresh}>Refresh events</Button>
  </div>
  {events.error?<p role="alert" className="rounded-2xl border border-line p-4">{events.error}</p>:null}
  {events.loading&&!events.error?<p role="status">Loading scheduled tournaments…</p>:null}
  {events.page?.items.length===0?<div className="rounded-3xl border-2 border-dashed border-ink/20 p-10 text-center">
   <h2 className="font-display text-2xl uppercase">No events scheduled</h2><p className="mt-2 text-muted">Check back for the next eight-player bracket.</p>
  </div>:null}
  <ul className="grid gap-5 md:grid-cols-2">{events.page?.items.map(row=>{
   const t=active?.id===row.id?active:row,reg=t.registration;
   const open=t.state==="registration"&&Date.parse(t.serverTime)<Date.parse(t.startsAt),joined=!!reg&&["registered","waitlist"].includes(reg.status);
   const inWindow=open&&Date.parse(t.serverTime)>=Date.parse(t.startsAt)-600_000;
   return <li key={t.id} className={cn("flex min-w-0 flex-col justify-between gap-6 rounded-3xl border-2 p-6 transition-[box-shadow,border-color]",joined?"border-ink shadow-[6px_6px_0_0_var(--color-lime)]":"border-ink/15")}>
    <div className="space-y-4">
     <div className="flex flex-wrap items-center gap-2"><Badge tone={t.state==="registration"?"lime":t.state==="live"?"ink":"neutral"}>
      {t.state==="live"?<LiveDot className="size-2" />:null}{t.state==="registration"?(t.registered>=8?"Full · waitlist":"Registration open"):roundStateLabel(t.state)}
     </Badge><DifficultyBadge difficulty={t.difficulty} /><span className="font-mono text-xs text-muted">Unranked</span></div>
     <h2 className="break-words font-display text-2xl uppercase leading-tight sm:text-3xl">{t.name}</h2>
     <dl className="grid gap-1.5 text-sm">
      <div className="flex items-center gap-2"><dt className="sr-only">Format</dt><Trophy aria-hidden="true" className="size-4" /><dd>8-player single elimination</dd></div>
      <div className="flex items-center gap-2"><dt className="sr-only">Start</dt><CalendarClock aria-hidden="true" className="size-4" /><dd><time dateTime={t.startsAt}>{new Date(t.startsAt).toLocaleString()}</time></dd></div>
      <div className="flex items-center gap-2"><dt className="sr-only">Players</dt><Users aria-hidden="true" className="size-4" /><dd>{t.registered} / 8 players · {t.waitlisted} waiting · {t.checkedIn} checked in</dd></div>
     </dl>
     <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{width:Math.min(100,t.registered/8*100)+"%"}} /></div>
    </div>
    <div className="space-y-3"><div className="flex flex-wrap gap-3">
     {open?events.signedIn?<Button disabled={events.busy} variant={joined?"secondary":"primary"} aria-pressed={joined} onClick={()=>void events.act(t.id,joined?"withdraw":"register")}>
      {joined?<Check aria-hidden="true" className="size-4" />:null}{joined?(reg?.status==="waitlist"?"On waitlist · leave":"Registered · withdraw"):(t.registered>=8?"Join waitlist":"Register")}
     </Button>:<Link href={"/sign-in?next="+encodeURIComponent("/tournaments?event="+t.id)} className="rounded-full bg-ink px-5 py-2 font-bold text-paper">Sign in to register</Link>:null}
     {joined&&open?<Button disabled={events.busy||!!reg?.checkedIn||!inWindow} variant="accent" onClick={()=>void events.act(t.id,"check-in")}>{reg?.checkedIn?"Checked in":"Check in"}</Button>:null}
     <Button disabled={events.busy} variant="secondary" onClick={()=>view(t.id)}>View bracket</Button>
    </div>{joined?<p className="font-mono text-xs text-muted">{reg?.status==="waitlist"?"Waitlist position "+reg.waitPosition+". ":""}{reg?.checkedIn?"Your spot is reserved. Withdraw before the start if you want to play elsewhere.":"Check in during the ten minutes before start."}</p>:null}</div>
   </li>;
  })}</ul>
  {events.page?.nextCursor?<Button variant="secondary" disabled={events.busy} onClick={()=>void events.more()}>Load more events</Button>:null}
  {active?<section ref={bracketRef} aria-labelledby="bracket-title" className="scroll-mt-24 space-y-6">
   <div className="space-y-2"><p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-muted">8-player bracket · unranked</p>
    <h2 id="bracket-title" className="break-words font-display text-3xl uppercase sm:text-4xl">{active.name}</h2></div>
   <p className="text-sm text-muted">Check in before the start, then confirm you are ready within 60 seconds each round. If only one player is ready, they advance. Draws and service problems pause the bracket for the organizer to review. Your handle is public in the bracket. Your rating does not change.</p>
   {active.state==="paused"?<p role="status" className="rounded-2xl border-2 border-ink p-4">Tournament paused: {matchReasonLabel(active.reason)}. Any match already in progress keeps running. The organizer can restart the round or cancel the tournament. A pause lasting 30 minutes cancels the tournament.</p>:null}
   {active.state==="cancelled"?<p role="status">Tournament cancelled: {matchReasonLabel(active.reason)}. No champion was awarded.</p>:null}
   {ownMatch?<div className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-ink bg-surface p-4">
    <p role="status" className="text-sm font-bold">Your round: {["Quarterfinals","Semifinals","Final"][ownMatch.round]} · {roundStateLabel(ownMatch.state)}{ownMatch.readyBy&&ownMatch.state==="ready"?" · Ready by "+new Date(ownMatch.readyBy).toLocaleTimeString():""}</p>
    {ownMatch.canReady?<Button variant="accent" disabled={events.busy||ownMatch.youReady} onClick={()=>void events.act(active.id,"ready",ownMatch.id)}>{ownMatch.youReady?"Ready · waiting":"I am ready"}</Button>:null}
    {ownMatch.duelId?<Link href={"/duel?match="+encodeURIComponent(ownMatch.duelId)} className="rounded-full bg-lime px-5 py-2 font-bold text-on-lime">Open your match</Link>:null}
   </div>:null}
   {active.matches.length?<Bracket name={active.name} live={active} />:<p className="text-sm text-muted">The bracket is drawn at the scheduled start when eight players have checked in.</p>}
  </section>:null}
 </div>;
}
