"use client";

import { Check, Copy, Info, Swords, Users } from "lucide-react";
import { useId, useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { DemoTag } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DEMO_PLAYER, DUEL_MINUTES } from "@/data/duel";
import { DIFFICULTIES } from "@/data/problems";
import { cn } from "@/lib/cn";
import type { Difficulty } from "@/types";
import { PlayerCard } from "./PlayerCard";

function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i += 1) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

export function DuelLobby({
  difficulty,
  onDifficulty,
  onQueue,
  queueButtonRef,
  friendPanel,
  rankedPanel,
  playerPanel,
}: {
  friendPanel?: React.ReactNode;
  rankedPanel?: React.ReactNode;
  playerPanel?: React.ReactNode;
  difficulty: Difficulty;
  onDifficulty: (difficulty: Difficulty) => void;
  onQueue: () => void;
  queueButtonRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const groupName = useId();

  async function copyCode() {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="1v1 competitive coding"
        title="Duel arena"
        description={friendPanel ? "Find a ranked opponent, invite a friend to an unranked duel, or explore the labelled demo bot." : "Race a scripted demo opponent on the same problem against the clock. No real players are connected and your code is never executed in this prototype."}
        aside={<DemoTag>{friendPanel ? "Ranked & private duels" : "Simulated opponents"}</DemoTag>}
      />

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card as="section" className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-2xl uppercase">
              <Swords aria-hidden="true" className="size-6" />
              Quick match
            </h2>
            <span className="font-mono text-xs text-muted">{rankedPanel ? "Ranked" : "Unranked demo"}</span>
          </div>

          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-bold">Choose difficulty</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {DIFFICULTIES.map((level) => {
                const selected = level === difficulty;
                return (
                  <label
                    key={level}
                    className={cn(
                      "relative flex cursor-pointer flex-col gap-1 rounded-2xl border-2 p-4 transition-[border-color,box-shadow]",
                      "has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink",
                      selected ? "border-ink shadow-[4px_4px_0_0_var(--color-lime)]" : "border-ink/15 hover:border-ink/40",
                    )}
                  >
                    <input
                      type="radio"
                      name={groupName}
                      value={level}
                      checked={selected}
                      onChange={() => onDifficulty(level)}
                      className="sr-only"
                    />
                    <span className="font-display text-xl uppercase">{level}</span>
                    <span className="font-mono text-xs text-muted">{DUEL_MINUTES[level]}:00 time limit</span>
                    {selected ? (
                      <Check aria-hidden="true" className="absolute right-3 top-3 size-5 rounded-full bg-lime p-0.5 text-on-lime" />
                    ) : null}
                  </label>
                );
              })}
            </div>
          </fieldset>

          {rankedPanel ?? <div className="flex flex-wrap items-center gap-4">
            <Button ref={queueButtonRef} size="lg" onClick={onQueue}>
              <Swords aria-hidden="true" className="size-5" />
              Find a demo opponent
            </Button>
            <p className="max-w-xs text-sm text-muted">Matches you with a scripted opponent in about three seconds.</p>
          </div>}
        </Card>

        {friendPanel ?? <Card as="section" tone="dark" className="flex flex-col gap-5">
          <h2 className="flex items-center gap-2 font-display text-2xl uppercase">
            <Users aria-hidden="true" className="size-6" />
            Play a friend
          </h2>
          {roomCode ? (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-paper/30 p-4">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-paper/60">Demo room code</p>
                <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-lime">{roomCode}</p>
              </div>
              <p className="text-sm text-paper/70">
                This code is for show only. Friend invites need the multiplayer backend, so nobody can join yet.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button variant="inverse" onClick={copyCode}>
                  {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
                  {copied ? "Copied" : "Copy code"}
                </Button>
                <Button variant="accent" onClick={onQueue}>
                  Play a demo opponent instead
                </Button>
              </div>
              <p role="status" className="sr-only">
                {copied ? "Room code copied" : ""}
              </p>
            </div>
          ) : (
            <>
              <p className="text-paper/70">
                Preview the private-room flow. A room code is generated in your browser; real invites arrive with the backend.
              </p>
              <Button
                variant="accent"
                className="self-start"
                onClick={() => {
                  setRoomCode(makeRoomCode());
                  setCopied(false);
                }}
              >
                Create demo room
              </Button>
            </>
          )}
        </Card>}
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,22rem)_1fr] md:items-start">
        {playerPanel ?? <PlayerCard player={DEMO_PLAYER} caption="Demo profile" />}
        <section aria-labelledby="duel-how" className="space-y-3 rounded-3xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="duel-how" className="flex items-center gap-2 text-sm font-bold">
            <Info aria-hidden="true" className="size-4" />
            {rankedPanel ? "How ranked duels work" : "How demo duels work"}
          </h2>
          <ul className="grid gap-2 text-sm text-ink/80">
            <li>{rankedPanel ? "The queue pairs real accounts by difficulty and a widening rating window." : "Opponents follow a fixed script. Their progress and events are simulated."}</li>
            <li>{rankedPanel ? "Run checks samples; the earliest received accepted Submit wins after pending earlier code resolves." : "Run and Submit are previews; nothing you write is executed or checked for correctness."}</li>
            <li>{rankedPanel ? "Ranked forfeits count as losses. Draws and voided matches do not change ratings. Friend rooms and demo bots are unranked." : "The simulated result depends only on who submits first, not on whether code is right."}</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
