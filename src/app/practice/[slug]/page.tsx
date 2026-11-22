import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProblemDescription } from "@/features/practice/ProblemDescription";
import { Workspace } from "@/features/practice/Workspace";
import { WorkspaceSkeleton } from "@/features/practice/WorkspaceSkeleton";
import { problemSlugSchema } from "@/lib/validation/problems";
import { getAdjacentProblems, getCatalogProblem, listCatalog } from "@/server/services/problems";

export async function generateStaticParams() {
  return (await listCatalog()).map((problem) => ({ slug: problem.slug }));
}

async function loadProblem(slug: string) {
  return problemSlugSchema.safeParse(slug).success ? getCatalogProblem(slug) : null;
}

export async function generateMetadata({ params }: PageProps<"/practice/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const problem = await loadProblem(slug);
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
  const problem = await loadProblem(slug);
  if (!problem) notFound();

  const { previous, next } = await getAdjacentProblems(slug);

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
