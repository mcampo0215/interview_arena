import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/server/db/client";
import type { Difficulty, Problem, ProblemSummary, Topic } from "@/types";

// Public catalog reads. These queries select only public columns and sample rows; hidden test cases are
// never loaded here. Results are cached across requests (tag "problems"); restart the server after reseeding.

export interface CatalogEntry extends ProblemSummary {
  ordinal: number;
}

export async function listCatalog(): Promise<CatalogEntry[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("problems");
  const rows = await prisma.problem.findMany({
    where: { isActive: true },
    orderBy: { ordinal: "asc" },
    select: { ordinal: true, slug: true, title: true, topic: true, difficulty: true, estimatedMinutes: true, summary: true },
  });
  return rows.map((row) => ({ ...row, topic: row.topic as Topic, difficulty: row.difficulty as Difficulty }));
}

export async function getCatalogProblem(slug: string): Promise<Problem | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("problems", `problem:${slug}`);
  const row = await prisma.problem.findFirst({
    where: { slug, isActive: true },
    select: {
      slug: true,
      title: true,
      topic: true,
      difficulty: true,
      estimatedMinutes: true,
      summary: true,
      statement: true,
      constraints: true,
      hints: true,
      starterCode: true,
      testCases: {
        where: { isSample: true },
        orderBy: { ordinal: "asc" },
        select: { displayInput: true, displayExpected: true, explanation: true },
      },
      _count: { select: { testCases: { where: { isSample: false } } } },
    },
  });
  if (!row) return null;
  const { testCases, _count, ...rest } = row;
  return {
    ...rest,
    topic: rest.topic as Topic,
    difficulty: rest.difficulty as Difficulty,
    sampleTests: testCases.map((test) => ({
      input: test.displayInput ?? "",
      expected: test.displayExpected ?? "",
      ...(test.explanation ? { explanation: test.explanation } : {}),
    })),
    hiddenTestCount: _count.testCases,
  };
}

export function toSummary(entry: CatalogEntry): ProblemSummary {
  const { slug, title, topic, difficulty, estimatedMinutes, summary } = entry;
  return { slug, title, topic, difficulty, estimatedMinutes, summary };
}

export async function getAdjacentProblems(slug: string): Promise<{ previous?: ProblemSummary; next?: ProblemSummary }> {
  const catalog = await listCatalog();
  const index = catalog.findIndex((entry) => entry.slug === slug);
  const at = (i: number) => (catalog[i] ? toSummary(catalog[i]) : undefined);
  return index < 0 ? {} : { previous: at(index - 1), next: at(index + 1) };
}
