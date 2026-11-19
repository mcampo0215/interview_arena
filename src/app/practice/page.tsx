import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Practice" };

const PLANNED = [
  "12+ original SWE problems with examples and constraints",
  "Search, topic, difficulty, and status filters",
  "Monaco Python editor with reset to starter code",
  "Clearly labeled demo Run / Submit console"
] as const;

export default function PracticePage() {
  return (
    <PlaceholderPage
      eyebrow="Solo practice"
      title="Problem explorer"
      description="Search and filter curated software engineering problems, then open a focused coding workspace."
      phase={2}
      planned={PLANNED}
    />
  );
}
