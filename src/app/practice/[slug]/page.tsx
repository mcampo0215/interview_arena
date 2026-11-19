import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PROBLEMS, getAdjacentProblems, getProblem } from "@/data/problems";
import { ProblemDescription } from "@/features/practice/ProblemDescription";
import { Workspace } from "@/features/practice/Workspace";
import { WorkspaceSkeleton } from "@/features/practice/WorkspaceSkeleton";

export function generateStaticParams() {
  return PROBLEMS.map((problem) => ({ slug: problem.slug }));
}

export async function generateMetadata({ params }: PageProps<"/practice/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const problem = getProblem(slug);
  return { title: problem ? problem.title : "Problem not found" };
}

export default function ProblemPage({ params }: PageProps<"/practice/[slug]">) {
  // Params are read inside Suspense so client navigations can show the skeleton instantly.
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <ProblemWorkspace params={params} />
    </Suspense>
  );
}

async function ProblemWorkspace({ params }: Pick<PageProps<"/practice/[slug]">, "params">) {
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) notFound();

  const { previous, next } = getAdjacentProblems(slug);

  return (
    <Workspace
      key={problem.slug}
      slug={problem.slug}
      title={problem.title}
      starterCode={problem.starterCode}
      sampleTests={problem.sampleTests}
      hiddenTestCount={problem.hiddenTestCount}
      description={<ProblemDescription problem={problem} previous={previous} next={next} />}
    />
  );
}
