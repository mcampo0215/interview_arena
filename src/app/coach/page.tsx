import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Coach" };

const PLANNED = [
  "Topic skill profile with animated progress",
  "Practice recommendations",
  "Example post-match feedback, clearly marked illustrative"
] as const;

export default function CoachPage() {
  return (
    <PlaceholderPage
      eyebrow="Progress insights"
      title="AI Coach"
      description="An illustrative preview of topic-level skill tracking and post-match feedback. No model is connected."
      phase={4}
      planned={PLANNED}
    />
  );
}
