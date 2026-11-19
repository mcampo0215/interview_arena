import { cn } from "@/lib/cn";

/** Pulsing status dot for live/simulated activity. Decorative; pair with a text label. */
export function LiveDot({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-flex size-2.5", className)}>
      <span className="absolute inset-0 rounded-full bg-lime-deep animate-live" />
      <span className="relative inline-flex size-2.5 rounded-full bg-lime-deep ring-2 ring-ink/80" />
    </span>
  );
}
