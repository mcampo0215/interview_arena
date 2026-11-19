import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Tournaments" };

const PLANNED = [
  "Tournament cards with mock schedules",
  "Local-only registration state",
  "Animated 8-player bracket with mobile text fallback"
] as const;

export default function TournamentsPage() {
  return (
    <PlaceholderPage
      eyebrow="Brackets"
      title="Tournaments"
      description="Browse mock tournaments and follow an animated 8-player single-elimination bracket."
      phase={4}
      planned={PLANNED}
    />
  );
}
