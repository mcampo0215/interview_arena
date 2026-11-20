import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { DemoTag } from "@/components/ui/Badge";
import { TOURNAMENTS } from "@/data/competition";
import { TournamentBoard } from "@/features/tournaments/TournamentBoard";

export const metadata: Metadata = { title: "Tournaments" };

export default function TournamentsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Brackets"
        title="Tournaments"
        description="Mock 8-player single-elimination events. Registration only changes this page's local demo state; schedules and results are fictional."
        aside={<DemoTag>Mock tournaments</DemoTag>}
      />
      <TournamentBoard tournaments={TOURNAMENTS} />
    </div>
  );
}
