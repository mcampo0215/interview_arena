import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { Difficulty } from "@/types";

type Tone = "neutral" | "lime" | "ink" | "outline" | "inverse" | "outline-inverse";

const tones: Record<Tone, string> = {
  neutral: "bg-paper-deep text-ink",
  lime: "bg-lime text-on-lime",
  ink: "bg-ink text-paper",
  outline: "border border-ink/25 text-ink",
  inverse: "bg-paper/10 text-paper",
  "outline-inverse": "border border-paper/40 text-paper",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const difficultyTone: Record<Difficulty, Tone> = {
  Easy: "outline",
  Medium: "neutral",
  Hard: "ink",
};

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  return <Badge tone={difficultyTone[difficulty]}>{difficulty}</Badge>;
}

/** Marks simulated or mock content so it is never mistaken for real data. */
export function DemoTag({
  children = "Demo data",
  inverse,
  className,
}: {
  children?: ReactNode;
  inverse?: boolean;
  className?: string;
}) {
  return (
    <Badge tone={inverse ? "outline-inverse" : "outline"} className={cn("border-dashed", className)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", inverse ? "bg-paper/60" : "bg-muted")} />
      {children}
    </Badge>
  );
}
