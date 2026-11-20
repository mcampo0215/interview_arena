import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Clock, Lightbulb } from "lucide-react";
import { Badge, DifficultyBadge } from "@/components/ui/Badge";
import { RichText } from "@/components/ui/RichText";
import type { Problem, ProblemSummary } from "@/types";
import { ProblemStatusIndicator } from "./ProblemStatusIndicator";

const sectionTitle = "font-mono text-xs font-bold uppercase tracking-[0.2em] text-muted";

export function ProblemDescription({
  problem,
  previous,
  next,
  context = "practice",
}: {
  problem: Problem;
  previous?: ProblemSummary;
  next?: ProblemSummary;
  /** Duels hide practice navigation and the demo player's progress status. */
  context?: "practice" | "duel";
}) {
  const practice = context === "practice";
  return (
    <article className="space-y-8 p-5 sm:p-8">
      {practice ? (
      <nav aria-label="Problem navigation" className="flex items-center justify-between gap-3">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-bold text-ink/70 hover:bg-ink/5 hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All problems
        </Link>
        <div className="flex items-center gap-1">
          {previous ? (
            <Link
              href={`/practice/${previous.slug}`}
              aria-label={`Previous problem: ${previous.title}`}
              className="grid size-9 place-items-center rounded-full border-2 border-ink/15 hover:border-ink"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Link>
          ) : null}
          {next ? (
            <Link
              href={`/practice/${next.slug}`}
              aria-label={`Next problem: ${next.title}`}
              className="grid size-9 place-items-center rounded-full border-2 border-ink/15 hover:border-ink"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          ) : null}
        </div>
      </nav>
      ) : null}

      <header className="space-y-4">
        <h1 className="font-display text-3xl uppercase leading-[0.95] sm:text-4xl">{problem.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <DifficultyBadge difficulty={problem.difficulty} />
          <Badge>{problem.topic}</Badge>
          <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
            <Clock aria-hidden="true" className="size-3.5" />~{problem.estimatedMinutes} min
          </span>
          {practice ? <ProblemStatusIndicator status={problem.status} className="ml-auto" /> : null}
        </div>
      </header>

      <section aria-label="Statement" className="space-y-3 leading-relaxed text-ink/85">
        {problem.statement.map((paragraph, index) => (
          <p key={index}>
            <RichText text={paragraph} />
          </p>
        ))}
      </section>

      <section aria-labelledby="examples-title" className="space-y-3">
        <h2 id="examples-title" className={sectionTitle}>
          Examples
        </h2>
        {problem.sampleTests.map((test, index) => (
          <div key={index} className="space-y-2 rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm font-extrabold">Example {index + 1}</p>
            <dl className="grid gap-1.5 font-mono text-[13px]">
              <div className="grid gap-x-3 sm:grid-cols-[5.5rem_1fr]">
                <dt className="text-muted">Input</dt>
                <dd className="break-words">{test.input}</dd>
              </div>
              <div className="grid gap-x-3 sm:grid-cols-[5.5rem_1fr]">
                <dt className="text-muted">Output</dt>
                <dd className="break-words font-bold">{test.expected}</dd>
              </div>
            </dl>
            {test.explanation ? <p className="text-sm text-muted">{test.explanation}</p> : null}
          </div>
        ))}
      </section>

      <section aria-labelledby="constraints-title" className="space-y-3">
        <h2 id="constraints-title" className={sectionTitle}>
          Constraints
        </h2>
        <ul className="grid gap-1.5 font-mono text-[13px]">
          {problem.constraints.map((constraint) => (
            <li key={constraint} className="flex gap-2">
              <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" />
              {constraint}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="hints-title" className="space-y-3">
        <h2 id="hints-title" className={sectionTitle}>
          Hints
        </h2>
        {problem.hints.map((hint, index) => (
          <details key={index} className="group rounded-2xl border border-line bg-surface px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold">
              <Lightbulb aria-hidden="true" className="size-4 group-open:fill-lime" />
              Hint {index + 1}
              <span className="ml-auto text-xs font-semibold text-muted group-open:hidden">Reveal</span>
            </summary>
            <p className="mt-2 text-sm text-ink/80">{hint}</p>
          </details>
        ))}
      </section>
    </article>
  );
}
