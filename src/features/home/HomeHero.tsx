"use client";

import { motion, useInView } from "motion/react";
import { Pause, Play, Swords, Code2 } from "lucide-react";
import { useRef, useState } from "react";
import { LiveDot } from "@/components/motion/LiveDot";
import { OrbitRadar } from "@/components/motion/OrbitRadar";
import { Ticker } from "@/components/motion/Ticker";
import { ButtonLink } from "@/components/ui/Button";
import type { HomeDTO } from "@/lib/validation/insights";
import type { TickerEvent } from "@/types";
import { cn } from "@/lib/cn";

const HEADLINE = [
  { text: "Outcode", highlight: false },
  { text: "the whole", highlight: false },
  { text: "room.", highlight: true },
] as const;

const PILLARS = ["Python workspace", "Head-to-head duels", "8-player brackets"] as const;

export function HomeHero({ overview, failed }: { overview: HomeDTO | null; failed: boolean }) {
  const events: TickerEvent[] = overview?.tournaments.length ? overview.tournaments.map(t => ({
    id: t.id, label: t.state === "registration" ? "Scheduled" : t.state === "live" ? "Live bracket" : "Paused bracket",
    action: t.name, detail: new Date(t.startsAt).toLocaleString(),
  })) : overview ? [{ id: "catalog", label: "Catalog", action: overview.problemCount + " active problems",
    detail: overview.topicCount + " topics · no events scheduled" }] : [];
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  // Stop the continuous loops while the hero is scrolled offscreen to save work.
  const inView = useInView(rootRef, { margin: "120px" });

  return (
    <div ref={rootRef} data-motion={paused || !inView ? "paused" : "running"}>
      <section
        aria-labelledby="hero-title"
        className="bg-grid relative overflow-hidden"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[1.15fr_1fr] lg:gap-6 lg:px-8 lg:pb-20 lg:pt-16">
          <div className="relative z-10 space-y-7">
            <p className="inline-flex items-center gap-2.5 rounded-full border border-ink/15 bg-paper px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-widest">
              <LiveDot />
              Software engineering · local beta
            </p>

            <h1
              id="hero-title"
              className="font-display text-[clamp(3.2rem,11vw,7.5rem)] leading-[0.86] uppercase tracking-tight"
            >
              {HEADLINE.map((line, index) => (
                <span key={line.text} className="block overflow-hidden pb-[0.06em]">
                  <motion.span
                    className={cn("inline-block", line.highlight && "bg-lime px-[0.12em] -mx-[0.04em] text-on-lime")}
                    initial={{ y: "105%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.7, delay: 0.1 + index * 0.09, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {line.text}
                  </motion.span>
                </span>
              ))}
            </h1>

            <motion.p
              className="max-w-xl text-lg leading-relaxed text-ink/75 sm:text-xl"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              Sharpen data structures and algorithms in timed 1v1 duels, brackets, and solo drills. Practice and competition use real local Python judging.
            </motion.p>

            <motion.div
              className="flex flex-wrap gap-3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
            >
              <ButtonLink href="/duel" size="lg">
                <Swords aria-hidden="true" className="size-5" />
                Start a Duel
              </ButtonLink>
              <ButtonLink href="/practice" size="lg" variant="secondary">
                <Code2 aria-hidden="true" className="size-5" />
                Practice Solo
              </ButtonLink>
            </motion.div>

            <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-1 font-mono text-xs font-semibold uppercase tracking-wider text-muted">
              {PILLARS.map((pillar) => (
                <li key={pillar} className="flex items-center gap-2">
                  <span aria-hidden="true" className="size-1.5 bg-ink" />
                  {pillar}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[34rem]">
            <OrbitRadar />
            <div className="absolute -left-2 top-[8%] rounded-2xl border-2 border-ink bg-paper px-3 py-2 shadow-[4px_4px_0_0_var(--color-ink)] animate-float sm:-left-6">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-muted">Lobby</p>
              <p className="text-sm font-bold">5 demo players</p>
            </div>
            <div
              className="theme-light absolute -right-1 bottom-[10%] rounded-2xl bg-ink px-3 py-2 text-paper shadow-[4px_4px_0_0_var(--color-lime)] animate-float sm:-right-4 dark:ring-1 dark:ring-white/10"
              style={{ animationDelay: "-3.5s" }}
            >
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-lime">Example round</p>
              <p className="text-sm font-bold">15:00 timed duel</p>
            </div>
          </div>
        </div>
      </section>

      <div className="theme-light flex flex-col border-y border-ink bg-ink text-paper sm:flex-row sm:items-center dark:border-white/10">
        <div className="flex items-center justify-between gap-3 border-b border-paper/15 px-4 py-2.5 sm:border-b-0 sm:border-r sm:px-6">
          <span className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-lime">
            <LiveDot />
            Public schedule
          </span>
          <button
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused((value) => !value)}
            className="inline-flex items-center gap-1.5 rounded-full border border-paper/30 px-3 py-1 text-xs font-bold hover:bg-paper hover:text-ink"
          >
            {paused ? <Play aria-hidden="true" className="size-3.5" /> : <Pause aria-hidden="true" className="size-3.5" />}
            {paused ? "Resume animations" : "Pause animations"}
          </button>
        </div>
        <div className="min-w-0 flex-1 py-3">
          {overview ? <Ticker events={events} label="Public tournament schedule and catalog" /> : <p role="status" className="px-6 text-sm text-paper/80">{failed ? "Public schedule unavailable." : "Loading public schedule…"}</p>}
        </div>
      </div>
    </div>
  );
}
