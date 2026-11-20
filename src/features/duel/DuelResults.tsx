"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, RotateCcw, Swords } from "lucide-react";
import { DemoTag } from "@/components/ui/Badge";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { formatClock, getOutcome, type DuelState, type MatchSetup } from "./duelMachine";

export function DuelResults({
  state,
  setup,
  onRematch,
  onLobby,
}: {
  state: DuelState;
  setup: MatchSetup;
  onRematch: () => void;
  onLobby: () => void;
}) {
  const outcome = getOutcome(state, setup);
  const stats = [
    { label: "Your submission", value: state.submittedAt !== null ? formatClock(state.submittedAt) : "None" },
    {
      label: `${setup.opponent.displayName} (simulated)`,
      value: setup.opponentFinishSec <= state.elapsed ? formatClock(setup.opponentFinishSec) : "Not yet",
    },
    { label: "Demo runs", value: String(state.runs) },
    { label: "Match clock", value: `${formatClock(state.elapsed)} / ${formatClock(setup.durationSec)}` },
  ];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <p role="status" className="sr-only">
        {outcome.title}. {outcome.detail}
      </p>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Eyebrow>Match result</Eyebrow>
          <DemoTag>Simulated outcome</DemoTag>
        </div>
        <motion.h1
          className="font-display text-[clamp(2.75rem,9vw,6rem)] uppercase leading-[0.9]"
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className={cn(outcome.kind === "win" && "bg-lime px-2 text-on-lime")}>{outcome.title}</span>
        </motion.h1>
        <p className="max-w-2xl text-lg text-muted">
          {outcome.detail} Against {setup.opponent.displayName} on{" "}
          <strong className="text-ink">{setup.problem.title}</strong>.
        </p>
      </div>

      <div className="rounded-2xl border-2 border-dashed border-ink/30 px-5 py-4">
        <p className="font-mono text-xs font-bold uppercase tracking-widest">Demo result — code not executed</p>
        <p className="mt-1 text-sm text-muted">
          This outcome is decided only by submission timing against a scripted opponent. Your code was not run or judged,
          and your rating is unchanged because demo matches are unranked.
        </p>
      </div>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            className="rounded-3xl border border-line bg-surface p-5"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 + index * 0.08 }}
          >
            <dt className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">{stat.label}</dt>
            <dd className="mt-2 font-display text-3xl tabular-nums">{stat.value}</dd>
          </motion.div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={onRematch}>
          <Swords aria-hidden="true" className="size-5" />
          Rematch ({state.difficulty})
        </Button>
        <Button size="lg" variant="secondary" onClick={onLobby}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Change difficulty
        </Button>
        <Link href={`/practice/${setup.problem.slug}`} className={buttonClasses({ size: "lg", variant: "ghost" })}>
          Practice this problem
          <ArrowUpRight aria-hidden="true" className="size-5" />
        </Link>
      </div>
    </div>
  );
}
