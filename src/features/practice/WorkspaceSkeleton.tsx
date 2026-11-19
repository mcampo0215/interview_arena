/** Placeholder shown while a problem workspace streams in. Mirrors the workspace layout to avoid layout shift. */
export function WorkspaceSkeleton() {
  return (
    <div
      role="status"
      className="flex flex-1 flex-col lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
    >
      <span className="sr-only">Loading problem</span>
      <div aria-hidden="true" className="space-y-6 border-b border-line p-5 sm:p-8 lg:border-b-0 lg:border-r">
        <div className="h-4 w-28 animate-pulse rounded bg-ink/10" />
        <div className="h-10 w-3/4 animate-pulse rounded bg-ink/10" />
        <div className="space-y-2">
          {[100, 92, 80, 96].map((width, index) => (
            <div key={index} className="h-3 animate-pulse rounded bg-ink/10" style={{ width: `${width}%` }} />
          ))}
        </div>
        <div className="h-28 animate-pulse rounded-2xl bg-ink/5" />
      </div>
      <div aria-hidden="true" className="h-[60vh] min-h-[360px] bg-editor lg:h-auto" />
    </div>
  );
}
