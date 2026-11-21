"use client";

import { AnimatePresence, motion } from "motion/react";
import { Flag, Pause, Play, RotateCcw, Send, TimerOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorInstance } from "@/components/editor/CodeEditor";
import { LazyCodeEditor } from "@/components/editor/LazyCodeEditor";
import { LiveDot } from "@/components/motion/LiveDot";
import { Button } from "@/components/ui/Button";
import { RankEmblem } from "@/components/ui/RankEmblem";
import { DEMO_PLAYER } from "@/data/duel";
import { ProblemDescription } from "@/features/practice/ProblemDescription";
import { cn } from "@/lib/cn";
import {
  formatClock,
  opponentProgress,
  opponentTimeline,
  type DuelAction,
  type DuelState,
  type FeedEvent,
  type MatchSetup,
} from "./duelMachine";

function yourStatus(state: DuelState): string {
  if (state.submitting) return "Submitting (demo)…";
  if (state.runs > 0) return `Ran samples ×${state.runs}`;
  if (state.edited) return "Writing code";
  return "Reading the problem";
}

const controlClass =
  "inline-flex h-8 items-center gap-1.5 rounded-full border border-paper/25 px-3 text-xs font-bold text-paper/85 transition-colors hover:border-paper hover:text-paper disabled:pointer-events-none disabled:opacity-40";

export function MatchView({
  state,
  setup,
  dispatch,
}: {
  state: DuelState;
  setup: MatchSetup;
  dispatch: (action: DuelAction) => void;
}) {
  const [confirming, setConfirming] = useState<"submit" | "forfeit" | null>(null);
  const editorRef = useRef<EditorInstance | null>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const remaining = setup.durationSec - state.elapsed;
  const progress = opponentProgress(setup, state.elapsed);
  const opponentDone = state.elapsed >= setup.opponentFinishSec;
  const locked = state.paused || state.submitting;

  const feed = useMemo<FeedEvent[]>(() => {
    const opponentEvents = opponentTimeline(setup).filter((event) => event.at <= state.elapsed);
    return [{ at: 0, actor: "system" as const, text: "Match started" }, ...opponentEvents, ...state.userEvents].sort(
      (a, b) => b.at - a.at,
    );
  }, [setup, state.elapsed, state.userEvents]);

  useEffect(() => {
    editorRef.current?.updateOptions({ readOnly: locked });
  }, [locked]);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  const announcement = state.paused
    ? "Match paused."
    : remaining <= 60
      ? "Under one minute remaining."
      : opponentDone
        ? `${setup.opponent.displayName} submitted (simulated).`
        : "Match in progress.";

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100dvh-4rem)]">
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <section aria-label="Match status" className="theme-light border-b border-ink bg-ink text-paper dark:border-white/10">
        <div className="grid items-center gap-4 px-4 py-3 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
          <div className="flex items-center gap-3">
            <RankEmblem tier={DEMO_PLAYER.tier} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-bold">You</p>
              <p className="font-mono text-xs text-paper/60">{yourStatus(state)}</p>
            </div>
          </div>

          <div className="flex flex-col items-center order-first lg:order-none">
            <p
              role="timer"
              aria-label={`Time remaining ${formatClock(remaining)}`}
              className={cn(
                "font-mono text-4xl font-bold tabular-nums",
                remaining <= 60 && "text-lime",
                state.paused && "opacity-50",
              )}
            >
              {formatClock(remaining)}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-paper/50">
              {state.paused ? "Paused" : `${setup.problem.difficulty} · ${formatClock(setup.durationSec)} limit`}
            </p>
          </div>

          <div className="flex items-center gap-3 lg:flex-row-reverse lg:text-right">
            <RankEmblem tier={setup.opponent.tier} size="sm" />
            <div className="min-w-0 flex-1 lg:max-w-64">
              <p className="flex items-center gap-2 text-sm font-bold lg:justify-end">
                {!opponentDone && !state.paused ? <LiveDot /> : null}
                {setup.opponent.displayName}
                <span className="rounded-full border border-dashed border-paper/40 px-1.5 font-mono text-[10px] uppercase text-paper/70">
                  Simulated
                </span>
              </p>
              <div
                role="progressbar"
                aria-label={`${setup.opponent.displayName} simulated progress`}
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-paper/15"
              >
                <motion.div
                  className="h-full rounded-full bg-lime"
                  initial={false}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-paper/10 px-4 py-2 sm:px-6">
          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-paper/50">
            Demo controls
          </span>
          <button type="button" className={controlClass} onClick={() => dispatch({ type: "TOGGLE_PAUSE" })} disabled={state.submitting}>
            {state.paused ? <Play aria-hidden="true" className="size-3.5" /> : <Pause aria-hidden="true" className="size-3.5" />}
            {state.paused ? "Resume" : "Pause"}
          </button>
          <button type="button" className={controlClass} onClick={() => dispatch({ type: "SIMULATE_TIMEOUT" })} disabled={state.submitting}>
            <TimerOff aria-hidden="true" className="size-3.5" />
            Simulate timeout
          </button>
          <button type="button" className={controlClass} onClick={() => setConfirming("forfeit")} disabled={state.submitting}>
            <Flag aria-hidden="true" className="size-3.5" />
            Forfeit
          </button>
          <button type="button" className={controlClass} onClick={() => dispatch({ type: "RESET" })} disabled={state.submitting}>
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Reset to lobby
          </button>
        </div>
      </section>

      <div className="flex flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <aside aria-label="Problem" className="border-b border-line bg-paper lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <ProblemDescription problem={setup.problem} context="duel" />
        </aside>

        <section aria-label="Your code" className="theme-light flex min-h-0 flex-col bg-editor text-paper">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-editor-line px-4 py-3">
            <span className="rounded-full border-2 border-paper/20 px-3 py-1 text-sm font-bold">Python 3</span>
            <div className="flex items-center gap-2">
              <Button variant="inverse" onClick={() => dispatch({ type: "RUN" })} disabled={locked}>
                <Play aria-hidden="true" className="size-4" />
                Run
              </Button>
              <Button variant="accent" onClick={() => setConfirming("submit")} disabled={locked || confirming !== null}>
                <Send aria-hidden="true" className="size-4" />
                Submit final
              </Button>
            </div>
          </div>

          {confirming ? (
            <div
              role="alertdialog"
              aria-labelledby="duel-confirm"
              className="flex flex-wrap items-center justify-between gap-3 border-b border-editor-line bg-lime px-4 py-2.5 text-on-lime"
            >
              <p id="duel-confirm" className="text-sm font-bold">
                {confirming === "submit"
                  ? "Submit your final answer? This ends the demo match."
                  : "Forfeit this demo match?"}
              </p>
              <div className="flex gap-2">
                <button
                  ref={confirmRef}
                  type="button"
                  onClick={() => setConfirming(null)}
                  className="rounded-full px-3 py-1.5 text-sm font-bold hover:bg-black/10"
                >
                  Keep playing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: confirming === "submit" ? "SUBMIT" : "FORFEIT" });
                    setConfirming(null);
                  }}
                  className="rounded-full bg-[#111210] px-3 py-1.5 text-sm font-bold text-[#f7f7f3] hover:bg-[#111210]/85"
                >
                  {confirming === "submit" ? "Submit" : "Forfeit"}
                </button>
              </div>
            </div>
          ) : null}

          <div className="relative h-[55vh] min-h-[320px] lg:h-auto lg:min-h-0 lg:flex-1">
            <LazyCodeEditor
              path={`duel-${state.matchNumber}-${setup.problem.slug}.py`}
              defaultValue={setup.problem.starterCode}
              onChange={() => dispatch({ type: "EDIT" })}
              editorRef={editorRef}
              ariaLabel={`Python editor for duel problem ${setup.problem.title}. Press Ctrl+M to toggle whether Tab moves focus.`}
            />
            {locked ? (
              <div className="absolute inset-0 z-10 grid place-items-center bg-editor/70 backdrop-blur-[2px]">
                <p className="rounded-full border border-paper/30 bg-editor px-4 py-2 font-mono text-sm">
                  {state.submitting ? "Submitting demo answer… not executed" : "Paused · editor locked"}
                </p>
              </div>
            ) : null}
          </div>

          <section aria-labelledby="feed-title" className="flex min-h-0 flex-col border-t border-editor-line bg-[#0c0d0e] lg:h-[34%]">
            <h2 id="feed-title" className="flex items-center justify-between border-b border-editor-line px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-widest">
              Match feed
              <span className="font-normal normal-case tracking-normal text-paper/50">Opponent activity is simulated</span>
            </h2>
            <ol role="log" aria-label="Match events" className="max-h-56 space-y-1.5 overflow-y-auto p-3 lg:max-h-none lg:flex-1">
              <AnimatePresence initial={false}>
                {feed.map((event) => (
                  <motion.li
                    key={`${event.actor}-${event.at}-${event.text}`}
                    layout
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-baseline gap-3 rounded-lg px-2 py-1 text-sm"
                  >
                    <span className="font-mono text-xs tabular-nums text-paper/55">{formatClock(event.at)}</span>
                    <span
                      className={cn(
                        "font-bold",
                        event.actor === "you" && "text-lime",
                        event.actor === "system" && "text-paper/60",
                      )}
                    >
                      {event.actor === "you" ? "You" : event.actor === "opponent" ? setup.opponent.displayName : "Arena"}
                    </span>
                    <span className="text-paper/80">{event.text}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </section>
        </section>
      </div>
    </div>
  );
}
