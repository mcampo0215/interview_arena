import type { Metadata } from "next";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const metadata: Metadata = { title: "Profile" };

const PLANNED = [
  "Mock identity and rank progression",
  "Achievements and match history",
  "Local-only personalization controls"
] as const;

export default function ProfilePage() {
  return (
    <PlaceholderPage
      eyebrow="Player card"
      title="Profile"
      description="A mock player identity with rank progression, achievements, match history, and topic strengths."
      phase={4}
      planned={PLANNED}
    />
  );
}
