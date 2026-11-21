import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { getProblem } from "@/data/problems";
import { ACHIEVEMENTS, MATCH_HISTORY, PROFILE, SKILLS } from "@/data/profile";
import { ProfileScreen } from "@/features/profile/ProfileScreen";

export const metadata: Metadata = { title: "Profile" };

const matches = MATCH_HISTORY.map((match) => ({ ...match, problemTitle: getProblem(match.problemSlug)?.title ?? match.problemSlug }));
const strengths = [...SKILLS].sort((a, b) => b.score - a.score).slice(0, 3);

export default function ProfilePage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Player card"
        title="Profile"
        description="Your player card. Accounts can save a display name, avatar color, and rating visibility. Match history and achievements stay demo data until ranked duels go live."
      />
      <ProfileScreen
        defaultName={PROFILE.displayName}
        rating={PROFILE.rating}
        history={PROFILE.ratingHistory}
        matches={matches}
        achievements={ACHIEVEMENTS}
        strengths={strengths}
      />
    </div>
  );
}
