"use client";

import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { OrbitRadar } from "@/components/motion/OrbitRadar";
import { DemoTag } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DEMO_PLAYER } from "@/data/duel";
import type { Difficulty } from "@/types";
import { formatClock, type MatchSetup } from "./duelMachine";
import { PlayerCard } from "./PlayerCard";

export function MatchmakingOverlay({
  phase,
  difficulty,
  countdown,
  setup,
  onCancel,
}: {
  phase: "searching" | "intro";
  difficulty: Difficulty;
  countdown: number;
  setup: MatchSetup;
  onCancel: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onCancel();
      return;
    }
    if (event.key !== "Tab") return;
    // Keep focus inside the dialog.
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled])");
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const searching = phase === "searching";

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="matchmaking-title"
      onKeyDown={onKeyDown}
      className="bg-grid fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 overflow-y-auto bg-paper/95 p-4 backdrop-blur-sm"
    >
      {searching ? (
        <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
          <OrbitRadar className="max-w-[16rem] sm:max-w-xs" />
          <div className="space-y-2">
            <h2 id="matchmaking-title" className="font-display text-3xl uppercase sm:text-4xl">
              Finding a demo opponent
            </h2>
            <p className="text-muted">
              {difficulty} · {formatClock(setup.durationSec)} time limit
            </p>
            <p role="status" className="text-sm text-muted">
              Simulated search. No real players are being matched.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex w-full max-w-4xl flex-col items-center gap-8">
          <h2 id="matchmaking-title" className="sr-only">
            Demo match found: You versus {setup.opponent.displayName}. Starting in {countdown || "now"}.
          </h2>
          <DemoTag>Demo opponent · scripted</DemoTag>
          <div className="grid w-full items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
            <motion.div initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
              <PlayerCard player={DEMO_PLAYER} caption="Demo profile" />
            </motion.div>
            <motion.p
              aria-hidden="true"
              className="text-center font-display text-5xl text-lime-deep sm:text-6xl"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.3, type: "spring", stiffness: 260, damping: 16 }}
            >
              VS
            </motion.p>
            <motion.div initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
              <PlayerCard player={setup.opponent} caption={`Demo opponent · ${setup.opponent.style}`} align="right" />
            </motion.div>
          </div>
          <div aria-hidden="true" className="grid h-28 place-items-center">
            <AnimatePresence mode="popLayout">
              <motion.span
                key={countdown}
                className="font-display text-8xl uppercase leading-none"
                initial={{ scale: 1.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {countdown > 0 ? countdown : <span className="bg-lime px-3 text-on-lime">Go</span>}
              </motion.span>
            </AnimatePresence>
          </div>
          <p className="text-sm text-muted">
            {setup.problem.difficulty} problem · {formatClock(setup.durationSec)} on the clock
          </p>
        </div>
      )}

      <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
        <X aria-hidden="true" className="size-4" />
        {searching ? "Cancel search" : "Leave before start"}
      </Button>
    </div>
  );
}
