"use client";

import Link from "next/link";
import { ArrowUpRight, Award, Lock } from "lucide-react";
import { useId, useState } from "react";
import { AnimatedBar } from "@/components/motion/AnimatedBar";
import { Badge, DemoTag } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { RankEmblem } from "@/components/ui/RankEmblem";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { cn } from "@/lib/cn";
import { TIER_FLOORS, tierFor } from "@/lib/rank";
import type { UpdateMeInput } from "@/lib/validation/profile";
import type { Achievement, CoachInsight, MatchRecord } from "@/types";
import type { MeDTO } from "@/types/api";
import { RatingChart } from "./RatingChart";

const AVATAR_COLORS = [
  { value: "lime", label: "Lime", className: "bg-lime text-on-lime" },
  { value: "ink", label: "Ink", className: "theme-light bg-ink text-paper" },
  { value: "amber", label: "Amber", className: "bg-[#e8b93c] text-[#2b2005]" },
  { value: "sky", label: "Sky", className: "bg-[#8fc8ff] text-[#0b2340]" },
] as const;

type AvatarColor = (typeof AVATAR_COLORS)[number]["value"];
type HistoryFilter = "all" | "Win" | "Loss" | "Draw" | "Cancelled";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
}

export interface MatchRow extends MatchRecord {
  problemTitle: string;
}

export interface ProfileAccount {
  me: MeDTO;
  save: (input: UpdateMeInput) => Promise<string | null>;
}

export function ProfileView({
  defaultName,
  rating: demoRating,
  history,
  matches,
  achievements,
  strengths,
  account,
}: {
  defaultName: string;
  rating: number;
  history: readonly number[];
  matches: readonly MatchRow[];
  achievements: readonly Achievement[];
  strengths: readonly CoachInsight[];
  /** When present, the card shows the signed-in user's saved profile and personalization is persisted. */
  account?: ProfileAccount;
}) {
  const saved = account?.me;
  const [name, setName] = useState(saved?.displayName ?? defaultName);
  const [color, setColor] = useState<AvatarColor>(saved?.avatarColor ?? "lime");
  const [showRating, setShowRating] = useState(saved?.showRating ?? true);
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [saveState, setSaveState] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message?: string }>({ kind: "idle" });
  const ids = { name: useId(), rating: useId(), colors: useId() };

  const rating = saved?.rating ?? demoRating;
  const dirty = saved
    ? name.trim() !== saved.displayName || color !== saved.avatarColor || showRating !== saved.showRating
    : false;

  async function onSave() {
    if (!account || !saved) return;
    const input: UpdateMeInput = {};
    if (name.trim() !== saved.displayName) input.displayName = name;
    if (color !== saved.avatarColor) input.avatarColor = color;
    if (showRating !== saved.showRating) input.showRating = showRating;
    setSaveState({ kind: "saving" });
    const error = await account.save(input);
    setSaveState(error ? { kind: "error", message: error } : { kind: "saved" });
  }

  const tier = tierFor(rating);
  const floors = [...TIER_FLOORS].reverse();
  const nextFloor = floors.find((floor) => floor.min > rating);
  const currentFloor = TIER_FLOORS.find((floor) => rating >= floor.min)!;
  const toNext = nextFloor ? Math.round(((rating - currentFloor.min) / (nextFloor.min - currentFloor.min)) * 100) : 100;
  const wins = matches.filter((match) => match.outcome === "Win").length;
  const visibleMatches = matches.filter((match) => filter === "all" || match.outcome === filter);
  const avatar = AVATAR_COLORS.find((option) => option.value === color)!;
  const unlocked = achievements.filter((achievement) => achievement.unlocked).length;

  return (
    <div className="space-y-12">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section aria-label="Player card" className="relative overflow-hidden rounded-3xl border-2 border-ink p-6 shadow-[6px_6px_0_0_var(--color-ink)] sm:p-8">
          <div className="flex flex-wrap items-center gap-6">
            <span aria-hidden="true" className={cn("grid size-24 shrink-0 place-items-center rounded-3xl font-display text-4xl", avatar.className)}>
              {initials(name || "?")}
            </span>
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {saved ? <Badge tone="lime">Your account</Badge> : <DemoTag>Demo profile</DemoTag>}
                <span className="font-mono text-xs text-muted">@{saved?.handle ?? "you"}</span>
              </div>
              <h2 className="break-words font-display text-4xl uppercase leading-none sm:text-5xl">{name.trim() || "Unnamed player"}</h2>
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <RankEmblem tier={tier} size="sm" />
                <span className="font-bold">{tier}</span>
                {showRating ? <span className="font-mono text-muted">· {rating} rating</span> : null}
                {saved ? null : (
                  <span className="font-mono text-muted">
                    · {wins}–{matches.length - wins} in last {matches.length}
                  </span>
                )}
              </p>
            </div>
          </div>
          {nextFloor ? (
            <div className="mt-8 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-bold">Progress to {nextFloor.tier}</span>
                <span className="font-mono text-muted">
                  {rating} / {nextFloor.min}
                </span>
              </div>
              <AnimatedBar
                value={toNext}
                label={`${saved ? "" : "Demo "}progress to ${nextFloor.tier}`}
                barClassName="bg-lime-deep"
              />
            </div>
          ) : null}
        </section>

        <section aria-labelledby="personalize-title" className="space-y-5 rounded-3xl border border-line bg-surface p-6">
          <div>
            <h2 id="personalize-title" className="font-display text-xl uppercase">
              Personalize
            </h2>
            <p className="text-xs text-muted">
              {saved
                ? "Saved to your account. Your handle is permanent."
                : "Applies to this page view only. Sign in to save these settings."}
            </p>
          </div>
          <div className="space-y-1.5">
            <label htmlFor={ids.name} className="text-sm font-bold">
              Display name
            </label>
            <input
              id={ids.name}
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
              className="h-11 w-full rounded-full border-2 border-ink/15 bg-paper px-4 text-sm font-semibold hover:border-ink/40 focus-visible:border-ink"
            />
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">Avatar color</legend>
            <div className="flex gap-3">
              {AVATAR_COLORS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "grid size-10 cursor-pointer place-items-center rounded-full ring-offset-2 ring-offset-paper has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink",
                    option.className,
                    color === option.value && "ring-3 ring-ink",
                  )}
                >
                  <input
                    type="radio"
                    name={ids.colors}
                    value={option.value}
                    checked={color === option.value}
                    onChange={() => setColor(option.value)}
                    className="sr-only"
                  />
                  <span className="sr-only">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={ids.rating} className="flex items-center justify-between gap-3 text-sm font-bold">
            Show rating publicly
            <input
              id={ids.rating}
              type="checkbox"
              checked={showRating}
              onChange={(event) => setShowRating(event.target.checked)}
              className="size-5 accent-[#b8e000]"
            />
          </label>
          {saved ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="accent"
                  onClick={() => void onSave()}
                  disabled={!dirty || saveState.kind === "saving" || name.trim().length === 0}
                >
                  {saveState.kind === "saving" ? "Saving…" : "Save changes"}
                </Button>
                <button
                  type="button"
                  disabled={!dirty}
                  onClick={() => {
                    setName(saved.displayName);
                    setColor(saved.avatarColor);
                    setShowRating(saved.showRating);
                    setSaveState({ kind: "idle" });
                  }}
                  className="text-sm font-bold underline underline-offset-4 hover:no-underline disabled:opacity-50"
                >
                  Discard
                </button>
              </div>
              <p
                role="status"
                className={cn("min-h-4 text-xs font-bold", saveState.kind === "error" ? "text-[#d4493b]" : "text-muted")}
              >
                {saveState.kind === "saved" && !dirty ? "Saved." : saveState.kind === "error" ? saveState.message : ""}
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setName(defaultName);
                setColor("lime");
                setShowRating(true);
              }}
              className="text-sm font-bold underline underline-offset-4 hover:no-underline"
            >
              Reset personalization
            </button>
          )}
        </section>
      </div>

      <section aria-labelledby="progression-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="progression-title" className="font-display text-3xl uppercase">
            Rank progression
          </h2>
          <span className="font-mono text-xs text-muted">
            {saved ? "Verified ranked rating history" : `Last ${history.length} demo matches`}
          </span>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 sm:p-6">
          <RatingChart history={history} demo={!saved} />
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="history-title" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="history-title" className="font-display text-3xl uppercase">
              Match history
            </h2>
            <SegmentedControl
              label="Filter matches"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "Win", label: "Wins" },
                { value: "Loss", label: "Losses" },
                ...(saved ? [{value:"Draw" as const,label:"Draws"},{value:"Cancelled" as const,label:"Cancelled"}] : []),
              ]}
            />
          </div>
          <p role="status" className="font-mono text-xs text-muted">
            {visibleMatches.length} {saved ? "loaded real matches" : "demo matches · simulated opponents"}
          </p>
          <ol className="grid gap-2">
            {visibleMatches.map((match) => (
              <li key={match.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-line bg-surface px-4 py-3">
                <Badge tone={match.outcome === "Win" ? "lime" : "ink"}>{match.outcome}</Badge>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">vs {match.opponent}</p>
                  <Link href={`/practice/${match.problemSlug}`} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
                    {match.problemTitle}
                  </Link>
                </div>
                <span className="font-mono text-xs text-muted">{saved ? (match.ranked ? "Ranked" : "Unranked") : "#"+match.id} · {match.durationLabel}</span>
                {saved ? <Link href={`/duel?match=${match.id}`} className="text-xs font-bold underline">View result</Link> : null}
                <span
                  className={cn("w-12 text-right font-mono text-sm font-bold tabular-nums", match.ratingDelta < 0 && "text-muted")}
                  aria-label={`Rating ${match.ratingDelta > 0 ? "plus" : "minus"} ${Math.abs(match.ratingDelta)}`}
                >
                  {match.ratingDelta > 0 ? "+" : match.ratingDelta < 0 ? "−" : ""}
                  {Math.abs(match.ratingDelta)}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <div className="space-y-10">
          <section aria-labelledby="achievements-title" className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <h2 id="achievements-title" className="font-display text-3xl uppercase">
                Achievements
              </h2>
              <span className="font-mono text-xs text-muted">
                {saved ? "Verified · " : ""}
                {unlocked} / {achievements.length}
              </span>
            </div>
            <ul className="grid grid-cols-2 gap-3">
              {achievements.map((achievement) => (
                <li
                  key={achievement.id}
                  className={cn(
                    "space-y-1 rounded-2xl border-2 p-3",
                    achievement.unlocked ? "border-ink" : "border-dashed border-ink/20 text-muted",
                  )}
                >
                  <p className="flex items-center gap-1.5 text-sm font-bold">
                    {achievement.unlocked ? (
                      <Award aria-hidden="true" className="size-4 fill-lime text-ink" />
                    ) : (
                      <Lock aria-hidden="true" className="size-4" />
                    )}
                    {achievement.title}
                    <span className="sr-only">{achievement.unlocked ? "(unlocked)" : "(locked)"}</span>
                  </p>
                  <p className="text-xs">{achievement.description}</p>
                </li>
              ))}
            </ul>
          </section>

          {!saved ? <section aria-labelledby="strengths-title" className="space-y-4">
            <h2 id="strengths-title" className="font-display text-3xl uppercase">
              Top topics
            </h2>
            <ul className="grid gap-4">
              {strengths.map((skill) => (
                <li key={skill.topic} className="space-y-1.5">
                  <div className="flex justify-between text-sm font-bold">
                    <span>{skill.topic}</span>
                    <span className="font-mono">{skill.score}</span>
                  </div>
                  <AnimatedBar value={skill.score} label={`${skill.topic} demo skill score`} />
                </li>
              ))}
            </ul>
            <Link href="/coach" className="inline-flex items-center gap-1 text-sm font-bold underline-offset-4 hover:underline">
              Full skill profile in Coach
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </section> : <p className="text-sm text-muted">Topic coaching will use real attempt data in Phase 7.</p>}
        </div>
      </div>
    </div>
  );
}
