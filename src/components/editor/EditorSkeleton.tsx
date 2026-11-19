import { Code2 } from "lucide-react";

export function EditorSkeleton() {
  return (
    <div className="flex h-full min-h-[inherit] w-full flex-col gap-3 bg-editor p-5" role="status">
      <span className="sr-only">Loading code editor</span>
      <div className="flex items-center gap-2 font-mono text-xs text-paper/50">
        <Code2 aria-hidden="true" className="size-4" />
        Loading editor…
      </div>
      {[72, 48, 60, 36, 54].map((width, index) => (
        <div
          key={index}
          aria-hidden="true"
          className="h-3 animate-pulse rounded bg-paper/10"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );
}
