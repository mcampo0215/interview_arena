import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { DIFFICULTIES, TOPICS } from "@/data/problems";
import { ProblemExplorer } from "@/features/practice/ProblemExplorer";
import { ProgressBadge } from "@/features/practice/ProgressStatus";
import { listCatalog, toSummary } from "@/server/services/problems";

export const metadata: Metadata = { title: "Practice" };

export default async function PracticePage() {
  const summaries = (await listCatalog()).map(toSummary);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Solo practice"
        title="Problem explorer"
        description="Original data structures and algorithms problems. Open one to work in a Python editor; Run and Submit are demo previews until backend judging exists."
        aside={
          <div className="flex flex-col items-start gap-2 md:items-end">
            <ProgressBadge total={summaries.length} />
          </div>
        }
      />
      <ProblemExplorer problems={summaries} topics={TOPICS} difficulties={DIFFICULTIES} />
    </div>
  );
}
