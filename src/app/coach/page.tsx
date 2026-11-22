import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { DemoTag } from "@/components/ui/Badge";
import { PROBLEMS, getProblem } from "@/data/problems";
import { DEMO_SOLVED_SLUGS, SAMPLE_FEEDBACK, SKILLS } from "@/data/profile";
import { CoachDashboard, type Recommendation } from "@/features/coach/CoachDashboard";

export const metadata: Metadata = { title: "Coach" };

const recommendations: Recommendation[] = [...SKILLS]
  .sort((a, b) => a.score - b.score)
  .slice(0, 3)
  .flatMap((skill) => {
    const problem =
      PROBLEMS.find((candidate) => candidate.topic === skill.topic && !DEMO_SOLVED_SLUGS.includes(candidate.slug)) ??
      PROBLEMS.find((candidate) => candidate.topic === skill.topic);
    return problem
      ? [{ slug: problem.slug, title: problem.title, topic: skill.topic, difficulty: problem.difficulty, reason: `${skill.topic} · demo score ${skill.score}` }]
      : [];
  });

const feedbackProblem = getProblem(SAMPLE_FEEDBACK.problemSlug)!;

export default function CoachPage() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow="Progress insights"
        title="AI Coach"
        description="A preview of how topic-level coaching could look. Every number and sentence here is a hand-written example."
        aside={<DemoTag>No model connected</DemoTag>}
      />
      <CoachDashboard
        skills={SKILLS}
        recommendations={recommendations}
        feedback={{
          opponent: SAMPLE_FEEDBACK.opponent,
          problemSlug: SAMPLE_FEEDBACK.problemSlug,
          problemTitle: feedbackProblem.title,
          points: SAMPLE_FEEDBACK.points,
        }}
      />
    </div>
  );
}
