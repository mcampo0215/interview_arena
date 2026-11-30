"use client";
import Link from "next/link";
import { useSkills } from "@/hooks/useSkills";
export function ProfileSkills() {
  const evidence = useSkills();
  const topics = evidence.data?.topics.filter(t => t.attempts > 0).sort((a,b) => b.solvedProblems-a.solvedProblems || b.attempts-a.attempts).slice(0,3) ?? [];
  return <section aria-labelledby="real-topics-title" className="space-y-4">
    <h2 id="real-topics-title" className="font-display text-3xl uppercase">Practiced topics</h2>
    {evidence.error ? <p role="alert" className="text-sm">{evidence.error} <button onClick={evidence.refresh} className="font-bold underline">Retry</button></p>
      : evidence.loading ? <p role="status" className="text-sm text-muted">Loading topic results…</p>
      : !topics.length ? <p className="text-sm text-muted">No submissions yet. Try a practice problem to get started.</p> : null}
    <ul className="grid gap-3">{topics.map(t => <li key={t.topic} className="text-sm">
      <p className="font-bold">{t.topic}</p><p className="text-muted">{t.solvedProblems} / {t.totalProblems} solved · {t.accepted} / {t.attempts} accepted submissions</p>
    </li>)}</ul>
    <Link href="/coach" className="inline-flex text-sm font-bold underline underline-offset-4">Full topic results in Coach</Link>
  </section>;
}
