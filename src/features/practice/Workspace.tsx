"use client";

import { Play, RotateCcw, Send } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { EditorInstance } from "@/components/editor/CodeEditor";
import { LazyCodeEditor } from "@/components/editor/LazyCodeEditor";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { TestCase } from "@/types";
import { ResultsConsole } from "./ResultsConsole";
import { useSubmission } from "@/hooks/useSubmission";

export function Workspace({
  slug,
  title,
  starterCode,
  sampleTests,
  hiddenTestCount,
  description,
  duelId,
  enabled = true,
}: {
  duelId?: string;
  enabled?: boolean;
  slug: string;
  title: string;
  starterCode: string;
  sampleTests: readonly TestCase[];
  hiddenTestCount: number;
  description: ReactNode;
}) {
  const [code, setCode] = useState(starterCode);
  const [draftRestored, setDraftRestored] = useState(false);
  const judge = useSubmission(slug, duelId);
  const consoleState = judge.state;
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const keepSubmitRef = useRef<HTMLButtonElement>(null);
  const keepEditingRef = useRef<HTMLButtonElement>(null);
  const editorRef = useRef<EditorInstance | null>(null);
  const languageId = useId();

  const edited = code !== starterCode;
  const pending = consoleState.kind === "pending" || judge.authPending || !enabled;

  useEffect(() => {
    if (confirmingReset) keepEditingRef.current?.focus();
  }, [confirmingReset]);

  useEffect(() => { if (confirmingSubmit) keepSubmitRef.current?.focus(); }, [confirmingSubmit]);

  function send(action: "run" | "submit") {
    if (!enabled) return;
    const latest = editorRef.current?.getModel()?.getValue() ?? code;
    judge.submit(action, latest);
  }

  function resetCode() {
    const editor = editorRef.current;
    const model = editor?.getModel();
    if (editor && model) {
      // An edit (rather than setValue) keeps the change on the undo stack, so Ctrl+Z restores the user's code.
      editor.pushUndoStop();
      editor.executeEdits("reset-to-starter", [{ range: model.getFullModelRange(), text: starterCode }]);
      editor.pushUndoStop();
    }
    setCode(starterCode);
    setConfirmingReset(false);
  }

  return (
    <div className="flex flex-1 flex-col lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside aria-label="Problem" className="border-b border-line bg-paper lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        {description}
      </aside>

      <section
        aria-label={`Code workspace for ${title}`}
        className="theme-light flex min-h-0 flex-col bg-editor text-paper"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-editor-line px-4 py-3">
          <div className="flex items-center gap-3">
            <label htmlFor={languageId} className="sr-only">
              Language
            </label>
            <select
              id={languageId}
              defaultValue="python"
              aria-describedby={`${languageId}-note`}
              className="h-9 rounded-full border-2 border-paper/20 bg-editor px-3 text-sm font-bold text-paper"
            >
              <option value="python">Python 3</option>
            </select>
            <span id={`${languageId}-note`} className="hidden font-mono text-[11px] text-paper/55 sm:inline">
              More languages after backend judging
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider",
                edited ? "text-lime" : "text-paper/55",
              )}
            >
              <span aria-hidden="true" className={cn("size-1.5 rounded-full", edited ? "bg-lime" : "bg-paper/30")} />
              {edited ? "Edited" : "Starter"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="inverse"
              onClick={() => setConfirmingReset(true)}
              disabled={!edited || confirmingReset}
              aria-label="Reset to starter code"
            >
              <RotateCcw aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
            <Button variant="inverse" onClick={() => send("run")} disabled={pending}>
              <Play aria-hidden="true" className="size-4" />
              Run
            </Button>
            <Button variant="accent" onClick={() => duelId ? setConfirmingSubmit(true) : send("submit")} disabled={pending || confirmingSubmit}>
              <Send aria-hidden="true" className="size-4" />
              Submit
            </Button>
          </div>
        </div>

        {confirmingSubmit ? <div role="alertdialog" aria-labelledby={`${languageId}-submit`} className="flex flex-wrap items-center justify-between gap-3 border-b border-editor-line bg-lime px-4 py-3 text-on-lime" onKeyDown={(e) => { if (e.key === "Escape") setConfirmingSubmit(false); }}>
          <p id={`${languageId}-submit`} className="text-sm font-bold">Send this code for final judging? Wrong answers can be retried before the deadline.</p>
          <Button ref={keepSubmitRef} variant="secondary" onClick={() => setConfirmingSubmit(false)}>Keep editing</Button>
          <Button disabled={pending} onClick={() => { setConfirmingSubmit(false); send("submit"); }}>Send submission</Button>
        </div> : null}

        {confirmingReset ? (
          <div
            role="alertdialog"
            aria-labelledby={`${languageId}-reset`}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-editor-line bg-lime px-4 py-2.5 text-on-lime"
          >
            <p id={`${languageId}-reset`} className="text-sm font-bold">
              Discard your edits and restore the starter code?
            </p>
            <div className="flex gap-2">
              <button
                ref={keepEditingRef}
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded-full px-3 py-1.5 text-sm font-bold hover:bg-ink/10"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={resetCode}
                className="rounded-full bg-ink px-3 py-1.5 text-sm font-bold text-paper hover:bg-ink/85"
              >
                Discard edits
              </button>
            </div>
          </div>
        ) : null}

        {draftRestored ? (
          <p className="border-b border-editor-line px-4 py-2 font-mono text-[11px] text-paper/55">
            Draft restored from earlier in this tab. Drafts live in memory only and clear on reload.
          </p>
        ) : null}

        <div className="h-[60vh] min-h-[360px] lg:h-auto lg:min-h-0 lg:flex-1">
          <LazyCodeEditor
            path={duelId ? `duel-${duelId}.py` : `${slug}.py`}
            defaultValue={starterCode}
            onChange={setCode}
            onDraftRestored={() => setDraftRestored(true)}
            editorRef={editorRef}
            ariaLabel={`Python editor for ${title}. Press Ctrl+M to toggle whether Tab moves focus.`}
          />
        </div>

        <div className="lg:h-[38%] lg:min-h-[220px]">
          <ResultsConsole
            state={consoleState}
            sampleTests={sampleTests}
            hiddenTestCount={hiddenTestCount}
            onClear={judge.clear}
            onRetry={judge.retry}
          />
        </div>
      </section>
    </div>
  );
}
