import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { ArrowUpRight, Clock, Trophy, Users } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Eyebrow } from "@/components/ui/Card";
import type { HomeDTO } from "@/lib/validation/insights";
import { cn } from "@/lib/cn";
function PreviewCard({ href, cta, label, dark, children }: { href: Route; cta: string; label: string; dark?: boolean; children: ReactNode }) {
  return <li className="min-w-0"><Link href={href}
    className={cn("group flex h-full flex-col justify-between gap-8 rounded-3xl border-2 p-6 transition-[transform,box-shadow] duration-300 hover:-translate-y-1",
      dark ? "theme-light border-ink bg-ink text-paper hover:shadow-[6px_6px_0_0_var(--color-lime)] dark:border-white/10"
        : "border-ink bg-paper hover:shadow-[6px_6px_0_0_var(--color-ink)]")}>
    <div className="space-y-4"><Eyebrow inverse={dark}>{label}</Eyebrow>{children}</div>
    <span className="inline-flex items-center gap-1.5 font-bold">{cta}<ArrowUpRight aria-hidden="true" className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
  </Link></li>;
}
export function HomePreviews({ overview, failed }: { overview: HomeDTO | null; failed: boolean }) {
  const featured = overview?.featured, tournament = overview?.tournaments[0];
  return <section aria-labelledby="previews-title" className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <h2 id="previews-title" className="font-display text-4xl uppercase leading-none sm:text-5xl">On the board</h2>
      <p className="max-w-sm text-sm text-muted">Real catalog and public tournament schedule. Your practice and match history stay private.</p>
    </div>
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr]">
      <PreviewCard href={featured ? "/practice/" + featured.slug as Route : "/practice"} cta="Open workspace" label="Featured challenge" dark>
        <h3 className="break-words font-display text-3xl uppercase leading-tight">{featured?.title ?? (overview ? "No active challenges" : failed ? "Catalog unavailable" : "Loading catalog…")}</h3>
        {featured ? <><p className="text-paper/70">{featured.summary}</p><div className="flex flex-wrap gap-2">
          <Badge tone="lime">{featured.topic}</Badge><Badge tone="inverse">{featured.difficulty}</Badge>
          <Badge tone="inverse"><Clock aria-hidden="true" className="size-3" />~{featured.estimatedMinutes} min</Badge>
        </div></> : null}
      </PreviewCard>
      <PreviewCard href="/tournaments" cta="View tournaments" label="Public schedule">
        <h3 className="break-words font-display text-2xl uppercase leading-tight">{tournament?.name ?? (overview ? "No events scheduled" : failed ? "Schedule unavailable" : "Loading schedule…")}</h3>
        {tournament ? <dl className="grid gap-2 text-sm">
          <div className="flex items-center gap-2"><dt className="sr-only">Format</dt><Trophy aria-hidden="true" className="size-4 shrink-0" /><dd>Single elimination · unranked</dd></div>
          <div className="flex items-center gap-2"><dt className="sr-only">Bracket size</dt><Users aria-hidden="true" className="size-4 shrink-0" /><dd>8-player bracket · {tournament.state}</dd></div>
          <div className="flex items-center gap-2"><dt className="sr-only">Schedule</dt><Clock aria-hidden="true" className="size-4 shrink-0" /><dd><time dateTime={tournament.startsAt}>{new Date(tournament.startsAt).toLocaleString()}</time></dd></div>
        </dl> : overview ? <p className="text-sm text-muted">Check back for the next real eight-player event.</p> : null}
      </PreviewCard>
      <PreviewCard href="/coach" cta="View your insights" label="Practice insights">
        <h3 className="font-display text-2xl uppercase leading-tight">Build your evidence</h3>
        <p className="text-sm text-muted">Your judged Submits become topic results and suggested drills. Sign in to see your private history.</p>
        {overview ? <div className="flex flex-wrap gap-2"><Badge>{overview.problemCount} active problems</Badge><Badge>{overview.topicCount} topics</Badge></div> : null}
      </PreviewCard>
    </ul>
  </section>;
}
