"use client";
import Link from "next/link";
import { ArrowUpRight, Target, TrendingUp } from "lucide-react";
import { useState } from "react";
import { AnimatedBar } from "@/components/motion/AnimatedBar";
import { DifficultyBadge } from "@/components/ui/Badge";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { useSkills } from "@/hooks/useSkills";
type Focus = "all" | "focus" | "consistent";
const OPTIONS: readonly { value: Focus; label: string }[] = [
  { value: "all", label: "All topics" }, { value: "focus", label: "Focus areas" }, { value: "consistent", label: "Consistent results" },
];

export function CoachDashboard() {
  const [focus, setFocus] = useState<Focus>("all");
  const evidence = useSkills(), data = evidence.data;
  if (evidence.error) return <p role="alert" className="rounded-2xl border border-line p-5">{evidence.error} <button onClick={evidence.refresh} className="font-bold underline">Retry</button></p>;
  if (evidence.loading) return <p role="status">Loading your results…</p>;
  if (!evidence.signedIn) return <div className="space-y-4 rounded-3xl border-2 border-dashed border-ink/25 p-6">
    <h2 className="font-display text-2xl uppercase">Find your next problem</h2>
    <p className="text-muted">Sign in to see your results and get suggestions for your next practice session.</p>
    <Link href="/sign-in?next=/coach" className="inline-flex rounded-full bg-ink px-5 py-2 font-bold text-paper">Sign in</Link>
  </div>;
  if (!data) return null;
  const visible = data.topics.filter(t => focus === "focus" ? t.attempts > 0 && (t.acceptanceRate! < 60 || t.solvedProblems < t.attemptedProblems)
    : focus === "consistent" ? t.attempts >= 5 && t.acceptanceRate! >= 70 : true);
  return <div className="space-y-12">
    <div role="note" className="space-y-2 rounded-2xl border-2 border-dashed border-ink/30 px-5 py-4">
      <p className="font-mono text-xs font-bold uppercase tracking-widest">Your practice so far</p>
      <p className="text-sm text-muted">Your acceptance rate is the share of submissions that passed every test. It includes practice and duels. Sample runs and service errors do not count; repeat submissions do.</p>
      <p className="text-sm font-bold">{data.totals.solvedProblems} / {data.totals.totalProblems} problems solved · {data.totals.accepted} accepted / {data.totals.attempts} submissions</p>
      <Button variant="secondary" onClick={evidence.refresh}>Refresh results</Button>
    </div>
    <section aria-labelledby="skills-title" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="skills-title" className="font-display text-3xl uppercase">Topic results</h2>
        <SegmentedControl label="Filter topics" options={OPTIONS} value={focus} onChange={setFocus} />
      </div>
      <p className="text-sm text-muted">Focus areas have an unsolved attempt or acceptance below 60%. Consistent results means at least five submissions with 70% acceptance. A few attempts can change these rates quickly.</p>
      <p role="status" className="sr-only">Showing {visible.length} topics</p>
      {!data.totals.attempts ? <p role="status">No submissions yet. Try a practice problem to get started.</p> : null}
      {!visible.length ? <p role="status">No topics meet this filter yet.</p> : null}
      <ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">{visible.map(t => <li key={t.topic} className="space-y-2">
        <div className="flex items-baseline justify-between gap-3"><p className="font-bold">{t.topic}</p><p className="font-mono text-sm tabular-nums">{t.acceptanceRate === null ? "No attempts" : t.acceptanceRate + "%"}</p></div>
        <AnimatedBar value={t.acceptanceRate ?? 0} label={t.topic + " acceptance rate"} barClassName={t.acceptanceRate !== null && t.acceptanceRate >= 70 ? "bg-lime-deep" : "bg-ink"} />
        <p className="text-sm text-muted">{t.accepted} accepted / {t.attempts} submissions · {t.solvedProblems} / {t.totalProblems} problems solved</p>
        <p className="font-mono text-xs text-muted">{t.lastAttemptAt ? <>Last result <time dateTime={t.lastAttemptAt}>{new Date(t.lastAttemptAt).toLocaleString()}</time></> : "No submissions yet"}</p>
      </li>)}</ul>
    </section>
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="recs-title" className="space-y-4 rounded-3xl border border-line bg-surface p-6">
        <h2 id="recs-title" className="flex items-center gap-2 font-display text-2xl uppercase"><Target aria-hidden="true" className="size-6" />What to try next</h2>
        <p className="text-sm text-muted">Pick up an unfinished problem or try a different topic. Once you have solved them all, revisit a problem you have not practiced recently.</p>
        {!data.recommendations.length ? <p className="text-sm text-muted">No practice suggestions right now.</p> : null}
        <ul className="grid gap-3">{data.recommendations.map(rec => <li key={rec.slug}>
          <Link href={"/practice/" + rec.slug} className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-ink/10 bg-paper p-4 transition-colors hover:border-ink">
            <span className="min-w-0 flex-1 space-y-1"><span className="block font-bold">{rec.title}</span><span className="block text-sm text-muted">{rec.reason}</span></span>
            <span className="flex shrink-0 items-center gap-2"><DifficultyBadge difficulty={rec.difficulty} /><ArrowUpRight aria-hidden="true" className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
          </Link>
        </li>)}</ul>
      </section>
      <section aria-labelledby="feedback-title" className="theme-light space-y-4 rounded-3xl border border-ink bg-ink p-6 text-paper dark:border-white/10">
        <h2 id="feedback-title" className="flex items-center gap-2 font-display text-2xl uppercase"><TrendingUp aria-hidden="true" className="size-6 text-lime" />Recent submissions</h2>
        <p className="text-sm text-paper/70">Your five latest submissions and their results.</p>
        {!data.recent.length ? <p className="text-sm text-paper/85">No results yet.</p> : null}
        <ol className="grid gap-3">{data.recent.map(result => <li key={result.id} className="space-y-1 rounded-2xl bg-paper/5 p-4">
          <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-lime">{result.verdict.replaceAll("_", " ")}</p>
          <Link href={"/practice/" + result.slug} className="text-sm font-bold underline underline-offset-4">{result.title}</Link>
          <p className="text-xs text-paper/70"><time dateTime={result.at}>{new Date(result.at).toLocaleString()}</time></p>
        </li>)}</ol>
      </section>
    </div>
  </div>;
}
