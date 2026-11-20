"use client";

import Link from "next/link";
import { ArrowUpRight, Bot, Target, TrendingUp } from "lucide-react";
import { useState } from "react";
import { AnimatedBar } from "@/components/motion/AnimatedBar";
import { DifficultyBadge } from "@/components/ui/Badge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { CoachInsight, Difficulty } from "@/types";

type Focus = "all" | "focus" | "strengths";

const FOCUS_OPTIONS: readonly { value: Focus; label: string }[] = [
  { value: "all", label: "All topics" },
  { value: "focus", label: "Focus areas" },
  { value: "strengths", label: "Strengths" },
];

export interface Recommendation {
  slug: string;
  title: string;
  topic: string;
  difficulty: Difficulty;
  reason: string;
}

export interface FeedbackSample {
  opponent: string;
  problemTitle: string;
  problemSlug: string;
  points: readonly { label: string; text: string }[];
}

export function CoachDashboard({
  skills,
  recommendations,
  feedback,
}: {
  skills: readonly CoachInsight[];
  recommendations: readonly Recommendation[];
  feedback: FeedbackSample;
}) {
  const [focus, setFocus] = useState<Focus>("all");
  const visible = skills.filter((skill) =>
    focus === "focus" ? skill.score < 60 : focus === "strengths" ? skill.score >= 70 : true,
  );

  return (
    <div className="space-y-12">
      <div role="note" className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-ink/30 px-5 py-4">
        <Bot aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest">Illustrative AI coach preview — no model connected</p>
          <p className="mt-1 text-sm text-muted">
            Scores, notes, and feedback below are hand-written examples for the demo player. Nothing is generated from your
            code, and no complexity or correctness analysis is performed.
          </p>
        </div>
      </div>

      <section aria-labelledby="skills-title" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="skills-title" className="font-display text-3xl uppercase">
            Skill profile
          </h2>
          <SegmentedControl label="Filter topics" options={FOCUS_OPTIONS} value={focus} onChange={setFocus} />
        </div>
        <p role="status" className="sr-only">
          Showing {visible.length} topics
        </p>
        <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          {visible.map((skill) => (
            <li key={skill.topic} className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-bold">{skill.topic}</p>
                <p className="font-mono text-sm tabular-nums">
                  {skill.score}
                  <span className="text-muted">/100</span>
                </p>
              </div>
              <AnimatedBar
                value={skill.score}
                label={`${skill.topic} demo skill score`}
                barClassName={skill.score >= 70 ? "bg-lime-deep" : skill.score < 60 ? "bg-ink/60" : "bg-ink"}
              />
              <p className="text-sm text-muted">
                {skill.note} <span className="font-mono text-xs">· {skill.matches} demo matches</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="recs-title" className="space-y-4 rounded-3xl border border-line bg-surface p-6">
          <h2 id="recs-title" className="flex items-center gap-2 font-display text-2xl uppercase">
            <Target aria-hidden="true" className="size-6" />
            Suggested drills
          </h2>
          <p className="text-sm text-muted">Picked from your three lowest-scoring demo topics.</p>
          <ul className="grid gap-3">
            {recommendations.map((rec) => (
              <li key={rec.slug}>
                <Link
                  href={`/practice/${rec.slug}`}
                  className="group flex items-center justify-between gap-4 rounded-2xl border-2 border-ink/10 bg-paper p-4 transition-colors hover:border-ink"
                >
                  <span className="min-w-0 space-y-1">
                    <span className="block font-bold">{rec.title}</span>
                    <span className="block text-sm text-muted">{rec.reason}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <DifficultyBadge difficulty={rec.difficulty} />
                    <ArrowUpRight aria-hidden="true" className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="feedback-title" className="theme-light space-y-4 rounded-3xl border border-ink bg-ink p-6 text-paper dark:border-white/10">
          <h2 id="feedback-title" className="flex items-center gap-2 font-display text-2xl uppercase">
            <TrendingUp aria-hidden="true" className="size-6 text-lime" />
            Post-match feedback
          </h2>
          <p className="text-sm text-paper/70">
            Example for a demo match vs {feedback.opponent} on{" "}
            <Link href={`/practice/${feedback.problemSlug}`} className="font-bold text-paper underline underline-offset-4">
              {feedback.problemTitle}
            </Link>
            . Illustrative only; based on the match timeline, not on code.
          </p>
          <dl className="grid gap-3">
            {feedback.points.map((point) => (
              <div key={point.label} className="rounded-2xl bg-paper/5 p-4">
                <dt className="font-mono text-[11px] font-bold uppercase tracking-widest text-lime">{point.label}</dt>
                <dd className="mt-1 text-sm text-paper/85">{point.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
