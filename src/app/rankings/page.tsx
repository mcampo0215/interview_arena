import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { DemoTag } from "@/components/ui/Badge";
import { LEADERBOARD } from "@/data/competition";
import { Leaderboard } from "@/features/rankings/Leaderboard";

export const metadata: Metadata = { title: "Rankings" };

export default function RankingsPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Leaderboards"
        title="Rankings"
        description="All-time standings for fictional demo players. Rank tiers: Bronze, Silver from 1300, Gold from 1500, Platinum from 1700."
        aside={<DemoTag>Demo leaderboard</DemoTag>}
      />
      <Leaderboard entries={LEADERBOARD} />
    </div>
  );
}
