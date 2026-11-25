"use client";
import { Info, Terminal } from "lucide-react";
import type { ReactNode } from "react";
import type { TestCase } from "@/types";
import type { JudgeConsoleState } from "@/hooks/useSubmission";
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid gap-1"><span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-paper/55">{label}</span>
    <code className="block overflow-x-auto whitespace-pre rounded-lg bg-paper/5 px-3 py-2 font-mono text-[13px] text-paper">{children}</code></div>;
}
export function ResultsConsole({ state, sampleTests, hiddenTestCount, onClear, onRetry }: {
  state: JudgeConsoleState; sampleTests: readonly TestCase[]; hiddenTestCount: number; onClear: () => void; onRetry: () => void;
}) {
  const title = state.kind === "result" ? state.result.verdict?.replaceAll("_", " ") ?? "Result"
    : state.kind === "pending" ? state.id ? state.status === "running" ? "Running tests…" : "Queued for judging…" : "Sending code…"
      : state.kind === "error" ? state.message : "Console ready. Sample cases listed.";
  return (
    <section aria-labelledby="console-title" className="flex h-full min-h-0 flex-col border-t border-editor-line bg-[#0c0d0e] text-paper">
      <div className="flex items-center justify-between gap-3 border-b border-editor-line px-4 py-2.5">
        <h2 id="console-title" className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-widest"><Terminal aria-hidden="true" className="size-4 text-lime" />Console</h2>
        {state.kind === "result" || state.kind === "error" ? <button onClick={onClear} className="rounded-full px-3 py-1 text-xs font-bold text-paper/70 hover:bg-paper/10">Clear</button> : null}
      </div>
      <p role="status" className="sr-only">{title}</p>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {state.kind === "idle" ? <>
          <p className="flex items-start gap-2 text-sm text-paper/70"><Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />Run checks samples. Submit checks samples and hidden tests. Judging requires an account.</p>
          <p className="text-xs text-paper/55">Submitted source is retained for 90 days. Drafts stay in this tab until you send them.</p>
          <ol className="grid gap-3">{sampleTests.map((test, index) => <li key={index} className="grid gap-2 rounded-2xl border border-editor-line p-3">
            <p className="text-xs font-bold">Sample case {index + 1}</p><Field label="Input">{test.input}</Field><Field label="Expected output">{test.expected}</Field>
          </li>)}</ol>
        </> : state.kind === "pending" ? <>
          <p className="font-mono text-sm text-paper/80">{title}</p><div className="h-1.5 rounded-full bg-lime/30" />
          <p className="text-xs text-paper/55">Your request continues if you leave this page. Return to fetch its current status.</p>
        </> : state.kind === "error" ? <>
          <p className="text-sm text-paper/80">{state.message}</p>
          {state.retryable ? <button onClick={onRetry} className="rounded-full border border-paper/25 px-3 py-1.5 text-xs font-bold">Retry last request</button> : <a href="/sign-in" className="inline-block rounded-full border border-paper/25 px-3 py-1.5 text-xs font-bold">Sign in</a>}
        </> : <>
          <div className="rounded-2xl border-2 border-lime bg-lime/10 px-4 py-3">
            <p className="font-mono text-xs font-bold uppercase tracking-widest text-lime">{title}</p>
            <p className="mt-1 text-sm text-paper/75">{state.result.verdict === "internal_error" ? "The judge could not complete this request. It does not count toward your attempts."
              : state.result.mode === "run" ? "Sample result only. Run does not update solved status." : "Submission judged against the problem suite."}</p>
          </div>
          <ol className="grid gap-3">{state.result.samples.map((test) => <li key={test.ordinal} className="grid gap-2 rounded-2xl border border-editor-line p-3">
            <p className="text-xs font-bold">Sample case {test.ordinal + 1} · {test.outcome.replaceAll("_", " ")}</p>
            <Field label="Input">{sampleTests[test.ordinal]?.input}</Field><Field label="Expected output">{sampleTests[test.ordinal]?.expected}</Field>
            {test.actual !== null ? <Field label="Your output">{test.actual}</Field> : null}
            {test.diagnostic ? <p className="text-xs text-paper/70">{test.diagnostic}</p> : null}
            {test.stdout ? <Field label="stdout">{test.stdout}</Field> : null}{test.stderr ? <Field label="stderr">{test.stderr}</Field> : null}
          </li>)}</ol>
          {state.result.mode === "submit" ? <p className="text-xs text-paper/55">{hiddenTestCount} hidden tests in this suite. Hidden-case outputs and pass counts are private.</p> : null}
        </>}
      </div>
    </section>
  );
}
