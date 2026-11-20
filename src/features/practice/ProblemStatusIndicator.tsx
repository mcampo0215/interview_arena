import { CheckCircle2, Circle, CircleDashed } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ProblemStatus } from "@/types";

export const STATUS_LABEL: Record<ProblemStatus, string> = {
  solved: "Solved",
  attempted: "Attempted",
  todo: "Not started",
};

export function ProblemStatusIndicator({ status, className }: { status: ProblemStatus; className?: string }) {
  const Icon = status === "solved" ? CheckCircle2 : status === "attempted" ? CircleDashed : Circle;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold", className)}>
      <Icon
        aria-hidden="true"
        className={cn(
          "size-4",
          status === "solved" && "fill-lime text-on-lime",
          status === "attempted" && "text-ink",
          status === "todo" && "text-muted",
        )}
      />
      {STATUS_LABEL[status]}
    </span>
  );
}
