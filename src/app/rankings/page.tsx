import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { LiveLeaderboard } from "@/features/rankings/LiveLeaderboard";
export const metadata:Metadata={title:"Rankings"};
export default function RankingsPage(){return <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
  <PageHeader eyebrow="Leaderboards" title="Rankings" description="Real ranked standings. Complete a ranked duel to appear. Bronze below 1300, Silver from 1300, Gold from 1500, Platinum from 1700. Hidden ratings are excluded." />
  <LiveLeaderboard />
</div>;}
