"use client";

import { loader, type Monaco } from "@monaco-editor/react";
import { useEffect, useRef, useState } from "react";
import { EditorSkeleton } from "./EditorSkeleton";

// Self-hosted copy produced by scripts/copy-monaco.mjs; avoids loading Monaco from a CDN.
loader.config({ paths: { vs: "/monaco/vs" } });

const THEME = "arena-dark";

export type EditorInstance = ReturnType<Monaco["editor"]["create"]>;

function defineTheme(monaco: Monaco) {
  monaco.editor.defineTheme(THEME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "7d8478", fontStyle: "italic" },
      { token: "keyword", foreground: "d8ff42" },
      { token: "string", foreground: "b9e3a3" },
      { token: "number", foreground: "f2c46d" },
    ],
    colors: {
      "editor.background": "#111315",
      "editor.lineHighlightBackground": "#1a1d20",
      "editorLineNumber.foreground": "#4a4f54",
      "editorLineNumber.activeForeground": "#d8ff42",
      "editorCursor.foreground": "#d8ff42",
      "editor.selectionBackground": "#d8ff4233",
      "editorIndentGuide.background1": "#25282b",
    },
  });
}

export interface CodeEditorProps {
  /** Model path. Each path keeps its own text and undo history for the life of the tab. */
  path: string;
  /** Used only when no model exists yet for `path`. */
  defaultValue: string;
  onChange: (value: string) => void;
  /** Called when an existing in-memory draft for `path` was reattached. */
  onDraftRestored?: () => void;
  ariaLabel: string;
  /** Receives the editor instance for imperative actions such as reset. */
  editorRef?: { current: EditorInstance | null };
}

/**
 * Minimal Monaco host. The editor is created in an effect and disposed in its cleanup, so it survives
 * React disconnecting and reconnecting effects (Next.js keeps visited routes alive in <Activity>).
 * Models are intentionally not disposed: they hold unsaved drafts across navigations.
 */
export default function CodeEditor({ path, defaultValue, onChange, onDraftRestored, ariaLabel, editorRef }: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const latest = useRef({ defaultValue, onChange, onDraftRestored, ariaLabel });

  useEffect(() => {
    latest.current = { defaultValue, onChange, onDraftRestored, ariaLabel };
  });

  useEffect(() => {
    let disposed = false;
    let editor: EditorInstance | undefined;
    let subscription: { dispose: () => void } | undefined;
    const init = loader.init();

    init
      .then((monaco) => {
        const container = containerRef.current;
        if (disposed || !container) return;
        defineTheme(monaco);

        const uri = monaco.Uri.parse(`inmemory://practice/${path}`);
        const existing = monaco.editor.getModel(uri);
        const model = existing ?? monaco.editor.createModel(latest.current.defaultValue, "python", uri);

        editor = monaco.editor.create(container, {
          model,
          theme: THEME,
          ariaLabel: latest.current.ariaLabel,
          fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
          fontSize: 14,
          lineHeight: 22,
          tabSize: 4,
          insertSpaces: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          padding: { top: 16, bottom: 16 },
          renderLineHighlight: "line",
          fixedOverflowWidgets: true,
          scrollbar: { alwaysConsumeMouseWheel: false },
        });
        subscription = model.onDidChangeContent(() => latest.current.onChange(model.getValue()));
        if (editorRef) editorRef.current = editor;

        if (existing && existing.getValue() !== latest.current.defaultValue) {
          latest.current.onChange(existing.getValue());
          latest.current.onDraftRestored?.();
        }
        setReady(true);
        // Monaco measures glyphs at creation; re-measure once the web font has loaded so the caret lines up.
        void document.fonts?.ready.then(() => {
          if (!disposed) monaco.editor.remeasureFonts();
        });
      })
      .catch((error: unknown) => {
        if ((error as { type?: string } | null)?.type !== "cancelation") console.error(error);
      });

    return () => {
      disposed = true;
      init.cancel();
      subscription?.dispose();
      if (editorRef && editorRef.current === editor) editorRef.current = null;
      editor?.dispose();
    };
  }, [path, editorRef]);

  return (
    <div className="relative h-full min-h-[inherit] w-full overflow-hidden">
      <div ref={containerRef} className="absolute inset-0" />
      {ready ? null : (
        <div className="absolute inset-0">
          <EditorSkeleton />
        </div>
      )}
    </div>
  );
}
