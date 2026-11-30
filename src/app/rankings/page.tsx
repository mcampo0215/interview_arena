import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { LiveLeaderboard } from "@/features/rankings/LiveLeaderboard";
export const metadata:Metadata={title:"Rankings"};
export default function RankingsPage(){return <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
  <PageHeader eyebrow="Leaderboards" title="Rankings" description="Complete a ranked match to join the leaderboard. Start in Bronze 1 and climb through 21 divisions to Zenith 3. Each division takes 100 points; the top division has no limit." />
  <LiveLeaderboard />
</div>;}
