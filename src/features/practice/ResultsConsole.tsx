"use client";

import { motion } from "motion/react";
import { CheckCircle2, CircleSlash, Info, Terminal } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { TestCase } from "@/types";

export type ConsoleState =
  | { kind: "idle" }
  | { kind: "pending"; action: "run" | "submit" }
  | { kind: "run"; attempt: number }
  | { kind: "submit"; attempt: number };

export const PENDING_MS = { run: 900, submit: 1400 } as const;

function DemoBanner({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border-2 border-lime bg-lime/10 px-4 py-3">
      <p className="font-mono text-xs font-bold uppercase tracking-widest text-lime">DEMO RESULT — code not executed</p>
      <p className="mt-1 text-sm text-paper/75">{children}</p>
    </div>
  );
}

function Field({ label, children, muted }: { label: string; children: ReactNode; muted?: boolean }) {
  return (
    <div className="grid gap-1">
      <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-paper/55">{label}</span>
      <code
        className={cn(
          "block overflow-x-auto whitespace-pre rounded-lg bg-paper/5 px-3 py-2 font-mono text-[13px]",
          muted ? "italic text-paper/55" : "text-paper",
        )}
      >
        {children}
      </code>
    </div>
  );
}

function statusLine(state: ConsoleState): string {
  switch (state.kind) {
    case "idle":
      return "Console ready. Sample cases listed.";
    case "pending":
      return state.action === "run" ? "Simulating run. No code is executed." : "Simulating submission. No code is executed.";
    case "run":
      return `Demo run ${state.attempt} shown. Code was not executed.`;
    case "submit":
      return `Demo submission ${state.attempt} received. Code was not executed or judged.`;
  }
}

export function ResultsConsole({
  state,
  sampleTests,
  hiddenTestCount,
  onClear,
}: {
  state: ConsoleState;
  sampleTests: readonly TestCase[];
  hiddenTestCount: number;
  onClear: () => void;
}) {
  return (
    <section aria-labelledby="console-title" className="flex h-full min-h-0 flex-col border-t border-editor-line bg-[#0c0d0e] text-paper">
      <div className="flex items-center justify-between gap-3 border-b border-editor-line px-4 py-2.5">
        <h2 id="console-title" className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest">
          <Terminal aria-hidden="true" className="size-4 text-lime" />
          Console
          {state.kind === "run" ? <span className="text-paper/50">· Run</span> : null}
          {state.kind === "submit" ? <span className="text-paper/50">· Submit</span> : null}
        </h2>
        {state.kind === "run" || state.kind === "submit" ? (
          <button
            type="button"
            onClick={onClear}
            className="rounded-full px-3 py-1 text-xs font-bold text-paper/70 hover:bg-paper/10 hover:text-paper"
          >
            Clear
          </button>
        ) : null}
      </div>

      <p role="status" className="sr-only">
        {statusLine(state)}
      </p>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {state.kind === "idle" ? (
          <>
            <p className="flex items-start gap-2 text-sm text-paper/70">
              <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              Run and Submit are demo previews. Nothing is executed in this prototype; real judging arrives with the
              backend.
            </p>
            <ol className="grid gap-3">
              {sampleTests.map((test, index) => (
                <li key={index} className="grid gap-2 rounded-2xl border border-editor-line p-3">
                  <p className="text-xs font-bold">Sample case {index + 1}</p>
                  <Field label="Input">{test.input}</Field>
                  <Field label="Expected output">{test.expected}</Field>
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {state.kind === "pending" ? (
          <div className="space-y-3 pt-2">
            <p className="font-mono text-sm text-paper/80">
              {state.action === "run" ? "Preparing demo run…" : "Preparing demo submission…"}
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-paper/10">
              <motion.div
                className="h-full rounded-full bg-lime"
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: PENDING_MS[state.action] / 1000, ease: "easeInOut" }}
              />
            </div>
            <p className="text-xs text-paper/50">Simulated delay only. Your code stays in the browser and is not run.</p>
          </div>
        ) : null}

        {state.kind === "run" ? (
          <>
            <DemoBanner>
              Demo run #{state.attempt}. Trace your solution against the expected outputs below; real test execution
              comes in the backend phase.
            </DemoBanner>
            <ol className="grid gap-3">
              {sampleTests.map((test, index) => (
                <li key={index} className="grid gap-2 rounded-2xl border border-editor-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold">Sample case {index + 1}</p>
                    <span className="inline-flex items-center gap-1 rounded-full border border-paper/25 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-paper/70">
                      <CircleSlash aria-hidden="true" className="size-3" />
                      Not judged
                    </span>
                  </div>
                  <Field label="Input">{test.input}</Field>
                  <Field label="Expected output">{test.expected}</Field>
                  <Field label="Your output" muted>
                    Not executed (demo)
                  </Field>
                  {test.explanation ? <p className="text-xs text-paper/55">{test.explanation}</p> : null}
                </li>
              ))}
            </ol>
          </>
        ) : null}

        {state.kind === "submit" ? (
          <>
            <DemoBanner>
              Demo submission #{state.attempt}. Nothing was sent or stored, and no verdict is produced because there is
              no judge yet.
            </DemoBanner>
            <ol className="grid gap-2 text-sm">
              <li className="flex items-center gap-3 rounded-xl bg-paper/5 px-3 py-2.5">
                <CheckCircle2 aria-hidden="true" className="size-4 shrink-0 text-lime" />
                <span className="flex-1">Submit action received (demo)</span>
                <span className="font-mono text-xs text-lime">Done</span>
              </li>
              <li className="flex items-center gap-3 rounded-xl bg-paper/5 px-3 py-2.5">
                <CircleSlash aria-hidden="true" className="size-4 shrink-0 text-paper/50" />
                <span className="flex-1">{sampleTests.length} sample tests</span>
                <span className="font-mono text-xs text-paper/50">Not executed</span>
              </li>
              <li className="flex items-center gap-3 rounded-xl bg-paper/5 px-3 py-2.5">
                <CircleSlash aria-hidden="true" className="size-4 shrink-0 text-paper/50" />
                <span className="flex-1">{hiddenTestCount} hidden tests</span>
                <span className="font-mono text-xs text-paper/50">Not executed</span>
              </li>
              <li className="flex items-center gap-3 rounded-xl bg-paper/5 px-3 py-2.5">
                <CircleSlash aria-hidden="true" className="size-4 shrink-0 text-paper/50" />
                <span className="flex-1">Verdict</span>
                <span className="font-mono text-xs text-paper/50">Unavailable in prototype</span>
              </li>
            </ol>
            <p className="text-xs text-paper/55">
              In the full product, a sandboxed server will run every test and report accepted, wrong answer, or
              time-limit results.
            </p>
          </>
        ) : null}
      </div>
    </section>
  );
}
