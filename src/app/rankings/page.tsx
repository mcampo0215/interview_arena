import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Rankings" };

const PLANNED = [
  "Rank, rating, wins, streak, and tier",
  "Working search and filters",
  "Clear demo leaderboard labeling"
] as const;

export default function RankingsPage() {
  return (
    <PlaceholderPage
      eyebrow="Leaderboards"
      title="Rankings"
      description="A demo leaderboard of fictional players with rating, wins, streaks, and rank tiers."
      phase={4}
      planned={PLANNED}
    />
  );
}
