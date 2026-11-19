import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { DIFFICULTIES, PROBLEMS, TOPICS, toSummary } from "@/data/problems";
import { ProblemExplorer } from "@/features/practice/ProblemExplorer";

export const metadata: Metadata = { title: "Practice" };

const summaries = PROBLEMS.map(toSummary);
const solvedCount = PROBLEMS.filter((problem) => problem.status === "solved").length;

export default function PracticePage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Solo practice"
        title="Problem explorer"
        description="Original data structures and algorithms problems. Open one to work in a Python editor; Run and Submit are demo previews until backend judging exists."
        aside={
          <div className="flex flex-col items-start gap-2 md:items-end">
            <Badge tone="ink">
              {solvedCount} / {PROBLEMS.length} solved
            </Badge>
            <span className="font-mono text-xs text-muted">Demo player progress</span>
          </div>
        }
      />
      <ProblemExplorer problems={summaries} topics={TOPICS} difficulties={DIFFICULTIES} />
    </div>
  );
}
