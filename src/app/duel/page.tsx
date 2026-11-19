import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Duels" };

const PLANNED = [
  "Quick match, difficulty select, and friend room (mock)",
  "Matchmaking radar with cancel",
  "Versus intro and countdown",
  "Timed duel workspace with simulated opponent feed and results"
] as const;

export default function DuelPage() {
  return (
    <PlaceholderPage
      eyebrow="1v1 competitive coding"
      title="Duel arena"
      description="Queue into a simulated head-to-head match, race the clock, and watch a demo opponent's progress."
      phase={3}
      planned={PLANNED}
    />
  );
}
