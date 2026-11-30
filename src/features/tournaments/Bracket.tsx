"use client";
import { matchReasonLabel, roundStateLabel } from "@/lib/match-labels";

import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Crown, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { TournamentDTO } from "@/lib/validation/tournament";
import type { Bracket as BracketData } from "@/types";

const ROUND_NAMES = ["Quarterfinals", "Semifinals", "Final"] as const;
const FIRST_ROUND_PAIRS = [
  [0, 7],
  [3, 4],
  [2, 5],
  [1, 6],
] as const;

interface Slot {
  entryId?: string | null;
  handle: string | null;
  seed: number | null;
}

function buildRounds(bracket: BracketData): Slot[][][] {
  const seedOf = (handle: string) => bracket.seeds.indexOf(handle) + 1;
  const rounds: Slot[][][] = [
    FIRST_ROUND_PAIRS.map(([a, b]) => [
      { handle: bracket.seeds[a], seed: a + 1 },
      { handle: bracket.seeds[b], seed: b + 1 },
    ]),
  ];
  for (let round = 1; round < ROUND_NAMES.length; round += 1) {
    const previousWinners = bracket.winners[round - 1];
    const matchCount = 4 >> round;
    rounds.push(
      Array.from({ length: matchCount }, (_, index) =>
        [0, 1].map((side) => {
          const handle = previousWinners?.[index * 2 + side] ?? null;
          return { handle, seed: handle ? seedOf(handle) : null };
        }),
      ),
    );
  }
  return rounds;
}

export function Bracket({ name, bracket = {seeds:[],winners:[]}, live }: { name: string; bracket?: BracketData; live?: TournamentDTO }) {
  const played = bracket.winners.length;
  const [revealed, setRevealed] = useState(played);
  const [replaying, setReplaying] = useState(false);
  const rounds:Slot[][][]=live?ROUND_NAMES.map((_,round)=>live.matches.filter(m=>m.round===round).map(m=>
    [m.aEntryId,m.bEntryId].map(entryId=>{const player=live.players.find(p=>p.id===entryId);return {entryId,handle:player?.handle??null,seed:player?.seed??null};}))):buildRounds(bracket);
  const champion = live ? live.players.find(p=>p.id===live.championEntryId)?.handle : revealed >= ROUND_NAMES.length ? bracket.winners[ROUND_NAMES.length - 1]?.[0] : undefined;

  useEffect(() => {
    if (live || !replaying || revealed >= played) return;
    const id = setTimeout(() => {
      setRevealed(revealed + 1);
      if (revealed + 1 >= played) setReplaying(false);
    }, 900);
    return () => clearTimeout(id);
  }, [replaying, revealed, played, live]);

  const stage = live ? (live.state==="completed"?"Champion crowned":live.state==="paused"?"Paused":"Live bracket") : revealed === 0 ? "Draw" : revealed >= ROUND_NAMES.length ? "Champion crowned" : `After ${ROUND_NAMES[revealed - 1]}`;

  return (
    <section aria-label={`${name} bracket`} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="font-mono text-sm font-semibold">
          Showing: {stage}
          {!live && played < ROUND_NAMES.length ? ` · ${played} of ${ROUND_NAMES.length} rounds played (simulated)` : ""}
        </p>
        {!live ? <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            aria-label="Previous round"
            onClick={() => {
              setReplaying(false);
              setRevealed((value) => Math.max(0, value - 1));
            }}
            disabled={revealed === 0 || replaying}
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </Button>
          <Button
            variant="secondary"
            aria-label="Next round"
            onClick={() => setRevealed((value) => Math.min(played, value + 1))}
            disabled={revealed >= played || replaying}
          >
            <ChevronRight aria-hidden="true" className="size-4" />
          </Button>
          <Button
            onClick={() => {
              setRevealed(0);
              setReplaying(true);
            }}
            disabled={replaying}
          >
            <Play aria-hidden="true" className="size-4" />
            Replay rounds
          </Button>
        </div> : null}
      </div>

      <div className="grid gap-6 md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,0.8fr)] md:gap-4">
        {rounds.map((matches, roundIndex) => (
          <div key={ROUND_NAMES[roundIndex]} className="flex min-w-0 flex-col">
            <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.2em] text-muted">{ROUND_NAMES[roundIndex]}</h3>
            <ol className="flex flex-1 flex-col justify-around gap-3">
              {matches.map((slots, matchIndex) => {
                const current=live?.matches.find(m=>m.round===roundIndex&&m.position===matchIndex);
                const visible = !!live || roundIndex === 0 || revealed >= roundIndex;
                const winner = live ? live.players.find(p=>p.id===current?.winnerEntryId)?.handle : revealed > roundIndex ? bracket.winners[roundIndex]?.[matchIndex] : undefined;
                return (
                  <li key={matchIndex} className="rounded-2xl border-2 border-ink/15 bg-surface p-2">
                    <span className="sr-only">
                      {ROUND_NAMES[roundIndex]} match {matchIndex + 1}:{" "}
                      {visible && slots[0].handle ? `${slots[0].handle} versus ${slots[1].handle}` : "to be decided"}
                      {winner ? `, winner ${winner}` : ""}.
                    </span>
                    <ul aria-hidden="true" className="grid gap-1">
                      {slots.map((slot, side) => {
                        const handle = visible ? slot.handle : null;
                        const won = winner !== undefined && (live ? current?.winnerEntryId === slot.entryId : handle === winner);
                        const lost = winner !== undefined && handle !== null && (live ? current?.winnerEntryId !== slot.entryId : handle !== winner);
                        return (
                          <motion.li
                            key={side}
                            layout
                            className={cn(
                              "flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-semibold transition-colors duration-500",
                              won && "bg-lime text-on-lime",
                              lost && "text-muted line-through decoration-1",
                            )}
                          >
                            <span className="w-4 font-mono text-[11px] opacity-60">{handle ? slot.seed : ""}</span>
                            <span className="truncate">{handle ?? "TBD"}</span>
                          </motion.li>
                        );
                      })}
                    </ul>
                    {current ? <p className="px-2.5 pt-1 font-mono text-[10px] text-muted">{roundStateLabel(current.state)}{current.reason ? " · "+matchReasonLabel(current.reason) : ""}</p> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}

        <div className="flex flex-col">
          <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-[0.2em] text-muted">Champion</h3>
          <div className="grid flex-1 place-items-center rounded-3xl border-2 border-dashed border-ink/20 p-4 text-center">
            <AnimatePresence mode="wait">
              {champion ? (
                <motion.div
                  key="champ"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: "spring", stiffness: 240, damping: 15 }}
                  className="min-w-0 max-w-full space-y-2"
                >
                  <Crown aria-hidden="true" className="mx-auto size-8 fill-lime text-ink" />
                  <p className="break-all font-display text-xl uppercase">{champion}</p>
                </motion.div>
              ) : (
                <motion.p key="tbd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-muted">
                  {live ? (live.state==="cancelled" ? "No champion awarded" : "Waiting for match results") : played < ROUND_NAMES.length ? "Still being played (simulated)" : "To be decided"}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
