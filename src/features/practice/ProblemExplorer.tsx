"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Clock, Search, X } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { Badge, DifficultyBadge } from "@/components/ui/Badge";
import { useProgress } from "@/hooks/useProgress";
import { cn } from "@/lib/cn";
import type { Difficulty, ProblemStatus, ProblemSummary, Topic } from "@/types";
import { ProblemStatusIndicator, STATUS_LABEL } from "./ProblemStatusIndicator";

type SortKey = "recommended" | "difficulty-asc" | "difficulty-desc" | "title" | "time";

const SORT_LABEL: Record<SortKey, string> = {
  recommended: "Recommended",
  "difficulty-asc": "Difficulty: easy first",
  "difficulty-desc": "Difficulty: hard first",
  title: "Title A–Z",
  time: "Shortest first",
};

const DIFFICULTY_RANK: Record<Difficulty, number> = { Easy: 0, Medium: 1, Hard: 2 };

const fieldClass =
  "h-11 rounded-full border-2 border-ink/15 bg-paper px-4 text-sm font-semibold transition-colors hover:border-ink/40 focus-visible:border-ink";

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full border-2 px-3.5 text-sm font-bold transition-colors",
        pressed ? "border-ink bg-ink text-paper" : "border-ink/15 bg-paper hover:border-ink/40",
      )}
    >
      {children}
    </button>
  );
}

export function ProblemExplorer({
  problems,
  topics,
  difficulties,
}: {
  problems: readonly ProblemSummary[];
  topics: readonly Topic[];
  difficulties: readonly Difficulty[];
}) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [status, setStatus] = useState<ProblemStatus | "all">("all");
  const [sort, setSort] = useState<SortKey>("recommended");
  const ids = { search: useId(), status: useId(), sort: useId(), statusNote: useId() };
  const progress = useProgress();
  const tracking = progress.state === "ready";
  const statusOf = progress.statusOf;
  // Status filtering only applies once the signed-in user's progress has loaded.
  const statusFilter = tracking ? status : "all";

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = problems.filter(
      (problem) =>
        (!needle ||
          problem.title.toLowerCase().includes(needle) ||
          problem.topic.toLowerCase().includes(needle) ||
          problem.summary.toLowerCase().includes(needle)) &&
        (!topic || problem.topic === topic) &&
        (!difficulty || problem.difficulty === difficulty) &&
        (statusFilter === "all" || statusOf(problem.slug) === statusFilter),
    );
    const sorted = [...filtered];
    switch (sort) {
      case "difficulty-asc":
        sorted.sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty]);
        break;
      case "difficulty-desc":
        sorted.sort((a, b) => DIFFICULTY_RANK[b.difficulty] - DIFFICULTY_RANK[a.difficulty]);
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case "time":
        sorted.sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
        break;
    }
    return sorted;
  }, [problems, query, topic, difficulty, statusFilter, statusOf, sort]);

  const filtersActive = query !== "" || topic !== null || difficulty !== null || statusFilter !== "all";

  function clearFilters() {
    setQuery("");
    setTopic(null);
    setDifficulty(null);
    setStatus("all");
  }

  return (
    <div className="space-y-8">
      <section aria-label="Filter problems" className="space-y-5 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <label htmlFor={ids.search} className="sr-only">
              Search problems
            </label>
            <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id={ids.search}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, topic, or keyword"
              className={cn(fieldClass, "w-full pl-10 placeholder:font-medium placeholder:text-muted")}
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={ids.status} className="shrink-0 text-xs font-bold uppercase tracking-wider text-muted">
              Status
            </label>
            <select
              id={ids.status}
              value={statusFilter}
              disabled={!tracking}
              aria-describedby={tracking ? undefined : ids.statusNote}
              onChange={(event) => setStatus(event.target.value as ProblemStatus | "all")}
              className={cn(fieldClass, "w-full disabled:opacity-50 md:w-auto")}
            >
              <option value="all">All</option>
              {(Object.keys(STATUS_LABEL) as ProblemStatus[]).map((key) => (
                <option key={key} value={key}>
                  {STATUS_LABEL[key]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor={ids.sort} className="shrink-0 text-xs font-bold uppercase tracking-wider text-muted">
              Sort
            </label>
            <select
              id={ids.sort}
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className={cn(fieldClass, "w-full md:w-auto")}
            >
              {(Object.keys(SORT_LABEL) as SortKey[]).map((key) => (
                <option key={key} value={key}>
                  {SORT_LABEL[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Difficulty</legend>
          <span aria-hidden="true" className="mr-1 w-20 text-xs font-bold uppercase tracking-wider text-muted">
            Difficulty
          </span>
          <Chip pressed={difficulty === null} onClick={() => setDifficulty(null)}>
            All
          </Chip>
          {difficulties.map((level) => (
            <Chip key={level} pressed={difficulty === level} onClick={() => setDifficulty(level)}>
              {level}
            </Chip>
          ))}
        </fieldset>

        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">Topic</legend>
          <span aria-hidden="true" className="mr-1 w-20 text-xs font-bold uppercase tracking-wider text-muted">
            Topic
          </span>
          <Chip pressed={topic === null} onClick={() => setTopic(null)}>
            All
          </Chip>
          {topics.map((name) => (
            <Chip key={name} pressed={topic === name} onClick={() => setTopic(name)}>
              {name}
            </Chip>
          ))}
        </fieldset>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="font-mono text-sm font-semibold">
          Showing {visible.length} of {problems.length} problems
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <p id={ids.statusNote} className="font-mono text-xs text-muted">
            {progress.state === "signed-out"
              ? "Sign in to track progress."
              : progress.state === "error"
                ? "Progress could not be loaded."
                : "Progress records once real judging launches."}
          </p>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-bold hover:bg-ink/5"
            >
              <X aria-hidden="true" className="size-4" />
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="grid place-items-center gap-4 rounded-3xl border-2 border-dashed border-ink/20 px-6 py-16 text-center">
          <p className="font-display text-2xl uppercase">No problems match</p>
          <p className="max-w-sm text-muted">Try a different keyword or loosen a filter.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-paper hover:bg-ink/85"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <ol className="grid gap-3">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((problem) => (
              <motion.li
                key={problem.slug}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.2 }}
              >
                <Link
                  href={`/practice/${problem.slug}`}
                  className="group grid gap-3 rounded-3xl border-2 border-ink/10 bg-paper p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-ink hover:shadow-[5px_5px_0_0_var(--color-ink)] sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
                >
                  <div className="min-w-0 space-y-1.5">
                    <h2 className="flex items-center gap-2 text-lg font-extrabold leading-tight">
                      {problem.title}
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                      />
                    </h2>
                    <p className="text-sm text-muted">{problem.summary}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <Badge>{problem.topic}</Badge>
                    <DifficultyBadge difficulty={problem.difficulty} />
                    <span className="inline-flex items-center gap-1 font-mono text-xs text-muted">
                      <Clock aria-hidden="true" className="size-3.5" />
                      {problem.estimatedMinutes}m
                    </span>
                    {tracking ? (
                      <ProblemStatusIndicator status={statusOf(problem.slug)} className="sm:w-28 sm:justify-end" />
                    ) : null}
                  </div>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </div>
  );
}
