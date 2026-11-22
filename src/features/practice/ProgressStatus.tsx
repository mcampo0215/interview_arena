"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { useProgress } from "@/hooks/useProgress";
import { cn } from "@/lib/cn";
import { ProblemStatusIndicator } from "./ProblemStatusIndicator";

/** Practice header summary: the signed-in user's solved count, or a sign-in prompt. */
export function ProgressBadge({ total }: { total: number }) {
  const { state, solvedCount } = useProgress();
  if (state === "loading") return <span aria-hidden="true" className="h-7 w-32 animate-pulse rounded-full bg-ink/10" />;
  if (state !== "ready") {
    return (
      <>
        <Badge tone="ink">{total} problems</Badge>
        <span className="font-mono text-xs text-muted">
          {state === "error" ? (
            "Progress unavailable right now"
          ) : (
            <Link href="/sign-in?next=/practice" className="underline underline-offset-4 hover:text-ink">
              Sign in to track progress
            </Link>
          )}
        </span>
      </>
    );
  }
  return (
    <>
      <Badge tone="ink">
        {solvedCount} / {total} solved
      </Badge>
      <span className="font-mono text-xs text-muted">Your progress</span>
    </>
  );
}

/** A problem's status for the signed-in user; renders nothing for signed-out visitors. */
export function ProblemProgressStatus({ slug, className }: { slug: string; className?: string }) {
  const { state, statusOf } = useProgress();
  if (state !== "ready") return <span aria-hidden="true" className={cn("hidden sm:block", className)} />;
  return <ProblemStatusIndicator status={statusOf(slug)} className={className} />;
}
