import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { ArrowUpRight, Clock, Trophy, Users } from "lucide-react";
import { Badge, DemoTag, DifficultyBadge } from "@/components/ui/Badge";
import { Eyebrow } from "@/components/ui/Card";
import { RECENT_MATCH, UPCOMING_TOURNAMENT } from "@/data/home";
import { FEATURED_PROBLEM_SLUG, getProblem } from "@/data/problems";
import { cn } from "@/lib/cn";

const featured = getProblem(FEATURED_PROBLEM_SLUG)!;

function PreviewCard({
  href,
  cta,
  label,
  dark,
  children,
}: {
  href: Route;
  cta: string;
  label: string;
  dark?: boolean;
  children: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "group flex h-full flex-col justify-between gap-8 rounded-3xl border-2 p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1",
          dark
            ? "theme-light border-ink bg-ink text-paper hover:shadow-[6px_6px_0_0_var(--color-lime)] dark:border-white/10"
            : "border-ink bg-paper hover:shadow-[6px_6px_0_0_var(--color-ink)]",
        )}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Eyebrow inverse={dark}>{label}</Eyebrow>
            <DemoTag inverse={dark} />
          </div>
          {children}
        </div>
        <span className="inline-flex items-center gap-1.5 font-bold">
          {cta}
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </span>
      </Link>
    </li>
  );
}

export function HomePreviews() {
  return (
    <section aria-labelledby="previews-title" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id="previews-title" className="font-display text-4xl uppercase leading-none sm:text-5xl">
          On the board
        </h2>
        <p className="max-w-sm text-sm text-muted">
          Previews built from demo data. Tournaments and match history open fully in later phases.
        </p>
      </div>

      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr]">
        <PreviewCard href={`/practice/${featured.slug}`} cta="Open workspace" label="Featured challenge" dark>
          <h3 className="font-display text-3xl uppercase leading-tight">{featured.title}</h3>
          <p className="text-paper/70">{featured.summary}</p>
          <div className="flex flex-wrap gap-2">
            <Badge tone="lime">{featured.topic}</Badge>
            <Badge tone="inverse">{featured.difficulty}</Badge>
            <Badge tone="inverse">
              <Clock aria-hidden="true" className="size-3" />~{featured.estimatedMinutes} min
            </Badge>
          </div>
        </PreviewCard>

        <PreviewCard href="/tournaments" cta="View tournaments" label="Upcoming tournament">
          <h3 className="font-display text-2xl uppercase leading-tight">{UPCOMING_TOURNAMENT.name}</h3>
          <dl className="grid gap-2 text-sm">
            <div className="flex items-center gap-2">
              <dt className="sr-only">Format</dt>
              <Trophy aria-hidden="true" className="size-4" />
              <dd>{UPCOMING_TOURNAMENT.format}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="sr-only">Bracket size</dt>
              <Users aria-hidden="true" className="size-4" />
              <dd>{UPCOMING_TOURNAMENT.playerCount}-player bracket</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt className="sr-only">Schedule</dt>
              <Clock aria-hidden="true" className="size-4" />
              <dd>{UPCOMING_TOURNAMENT.scheduleLabel}</dd>
            </div>
          </dl>
        </PreviewCard>

        <PreviewCard href="/profile" cta="Match history" label="Recent match">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl uppercase leading-tight">
              You <span className="text-muted">vs</span> @{RECENT_MATCH.opponentHandle}
            </h3>
            <Badge tone={RECENT_MATCH.outcome === "Win" ? "lime" : "ink"}>{RECENT_MATCH.outcome}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>{RECENT_MATCH.topic}</Badge>
            <DifficultyBadge difficulty="Medium" />
          </div>
          <p className="text-sm text-muted">
            {RECENT_MATCH.score} · {RECENT_MATCH.durationLabel} · simulated opponent
          </p>
        </PreviewCard>
      </ul>
    </section>
  );
}
