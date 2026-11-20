"use client";

import { CalendarClock, Check, Trophy, Users } from "lucide-react";
import { useRef, useState } from "react";
import { LiveDot } from "@/components/motion/LiveDot";
import { Badge, DifficultyBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import type { Tournament, TournamentStatus } from "@/types";
import { Bracket } from "./Bracket";

const STATUS_LABEL: Record<TournamentStatus, string> = {
  registration: "Registration open",
  full: "Full · waitlist",
  live: "Simulated live",
  completed: "Completed",
};

export function TournamentBoard({ tournaments }: { tournaments: readonly Tournament[] }) {
  const [joined, setJoined] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState("");
  const withBrackets = tournaments.filter((tournament) => tournament.bracket);
  const [selected, setSelected] = useState(withBrackets[0]?.id ?? "");
  const bracketRef = useRef<HTMLElement>(null);
  const active = withBrackets.find((tournament) => tournament.id === selected);

  function toggle(tournament: Tournament) {
    const next = new Set(joined);
    const waitlist = tournament.status === "full";
    if (next.has(tournament.id)) {
      next.delete(tournament.id);
      setMessage(`${waitlist ? "Left the waitlist for" : "Withdrew from"} ${tournament.name} (demo).`);
    } else {
      next.add(tournament.id);
      setMessage(`${waitlist ? "Joined the waitlist for" : "Registered for"} ${tournament.name} (demo, this tab only).`);
    }
    setJoined(next);
  }

  function viewBracket(id: string) {
    setSelected(id);
    bracketRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="space-y-14">
      <p role="status" className="sr-only">
        {message}
      </p>
      <ul className="grid gap-5 md:grid-cols-2">
        {tournaments.map((tournament) => {
          const isJoined = joined.has(tournament.id);
          const registered = tournament.registered + (isJoined && tournament.status === "registration" ? 1 : 0);
          const fill = Math.round((registered / tournament.capacity) * 100);
          return (
            <li
              key={tournament.id}
              className={cn(
                "flex flex-col justify-between gap-6 rounded-3xl border-2 p-6 transition-[box-shadow,border-color]",
                isJoined ? "border-ink shadow-[6px_6px_0_0_var(--color-lime)]" : "border-ink/15",
              )}
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={tournament.status === "registration" ? "lime" : tournament.status === "live" ? "ink" : "neutral"}>
                    {tournament.status === "live" ? <LiveDot className="size-2" /> : null}
                    {STATUS_LABEL[tournament.status]}
                  </Badge>
                  <DifficultyBadge difficulty={tournament.difficulty} />
                </div>
                <h2 className="font-display text-2xl uppercase leading-tight sm:text-3xl">{tournament.name}</h2>
                <dl className="grid gap-1.5 text-sm">
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Format</dt>
                    <Trophy aria-hidden="true" className="size-4" />
                    <dd>{tournament.format}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Schedule</dt>
                    <CalendarClock aria-hidden="true" className="size-4" />
                    <dd>{tournament.scheduleLabel}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Players</dt>
                    <Users aria-hidden="true" className="size-4" />
                    <dd>
                      {registered} / {tournament.capacity} players
                    </dd>
                  </div>
                </dl>
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${fill}%` }} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {tournament.status === "registration" || tournament.status === "full" ? (
                  <Button variant={isJoined ? "secondary" : "primary"} aria-pressed={isJoined} onClick={() => toggle(tournament)}>
                    {isJoined ? <Check aria-hidden="true" className="size-4" /> : null}
                    {tournament.status === "full"
                      ? isJoined
                        ? "On waitlist · leave"
                        : "Join waitlist"
                      : isJoined
                        ? "Registered · withdraw"
                        : "Register"}
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => viewBracket(tournament.id)}>
                    View bracket
                  </Button>
                )}
                {isJoined ? <span className="font-mono text-xs text-muted">Demo only · not saved</span> : null}
              </div>
            </li>
          );
        })}
      </ul>

      {active?.bracket ? (
        <section ref={bracketRef} aria-labelledby="bracket-title" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-muted">8-player bracket</p>
              <h2 id="bracket-title" className="font-display text-3xl uppercase sm:text-4xl">
                {active.name}
              </h2>
            </div>
            <SegmentedControl
              label="Choose bracket"
              value={selected}
              onChange={setSelected}
              options={withBrackets.map((tournament) => ({ value: tournament.id, label: tournament.name }))}
            />
          </div>
          <Bracket key={active.id} name={active.name} bracket={active.bracket} />
        </section>
      ) : null}
    </div>
  );
}
