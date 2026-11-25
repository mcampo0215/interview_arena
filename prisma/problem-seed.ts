import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { DIFFICULTIES, PROBLEMS, TOPICS } from "../src/data/problems";
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";

// Loads authored content (src/data/problems.ts) and judge suites (judge/suites/*.json), checks that they agree,
// and upserts them. Safe to run repeatedly: test cases are only rewritten when a suite's hash changes.

const SUITES_DIR = path.join(process.cwd(), "judge", "suites");

const jsonValue: z.ZodType<Prisma.InputJsonValue | null> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(z.string(), jsonValue)]),
) as z.ZodType<Prisma.InputJsonValue | null>;

const caseSchema = z.strictObject({ args: z.record(z.string(), jsonValue), expected: jsonValue });
const sampleSchema = caseSchema.extend({ displayInput: z.string(), displayExpected: z.string() });

const suiteSchema = z.strictObject({
  schema: z.literal(1),
  slug: z.string(),
  entryPoint: z.string().regex(/^[a-z_][a-z0-9_]*$/),
  argOrder: z.array(z.string()).min(1),
  argTypes: z.record(z.string(), z.literal("tree")),
  returnType: z.enum(["json", "node_or_int"]),
  comparator: z.union([
    z.strictObject({ type: z.literal("exact") }),
    z.strictObject({ type: z.literal("float_list"), tolerance: z.number().positive() }),
    z.strictObject({ type: z.literal("ticket_pair") }),
  ]),
  timeLimitMs: z.number().int().positive(),
  memoryLimitMb: z.number().int().positive(),
  suiteHash: z.string().regex(/^[0-9a-f]{64}$/),
  samples: z.array(sampleSchema).min(1),
  hidden: z.array(caseSchema).min(1),
});

export type Suite = z.infer<typeof suiteSchema>;

export function loadSuites(): Map<string, Suite> {
  const suites = new Map<string, Suite>();
  for (const file of readdirSync(SUITES_DIR).filter((name) => name.endsWith(".json")).sort()) {
    const suite = suiteSchema.parse(JSON.parse(readFileSync(path.join(SUITES_DIR, file), "utf8")));
    if (`${suite.slug}.json` !== file) throw new Error(`${file}: slug mismatch`);
    suites.set(suite.slug, suite);
  }
  return suites;
}

/** Throws with every mismatch between authored content and suites. */
export function checkContentMatchesSuites(suites: Map<string, Suite>): void {
  const problems: string[] = [];
  const slugs = new Set(PROBLEMS.map((p) => p.slug));
  for (const slug of suites.keys()) if (!slugs.has(slug)) problems.push(`suite without content: ${slug}`);
  for (const content of PROBLEMS) {
    const suite = suites.get(content.slug);
    if (!suite) {
      problems.push(`content without suite: ${content.slug}`);
      continue;
    }
    if (!TOPICS.includes(content.topic)) problems.push(`${content.slug}: unknown topic`);
    if (!DIFFICULTIES.includes(content.difficulty)) problems.push(`${content.slug}: unknown difficulty`);
    if (!new RegExp(`^def ${suite.entryPoint}\\(`, "m").test(content.starterCode)) {
      problems.push(`${content.slug}: starter code does not define ${suite.entryPoint}()`);
    }
    if (content.sampleTests.length !== suite.samples.length) {
      problems.push(`${content.slug}: ${content.sampleTests.length} displayed samples vs ${suite.samples.length} structured`);
      continue;
    }
    content.sampleTests.forEach((shown, i) => {
      const structured = suite.samples[i];
      if (shown.input !== structured.displayInput) problems.push(`${content.slug} sample ${i}: input "${shown.input}" != "${structured.displayInput}"`);
      if (shown.expected !== structured.displayExpected) problems.push(`${content.slug} sample ${i}: expected "${shown.expected}" != "${structured.displayExpected}"`);
    });
  }
  if (problems.length) throw new Error(`Problem content and judge suites disagree:\n  ${problems.join("\n  ")}`);
}

export async function seedProblems(prisma: PrismaClient): Promise<{ upserted: number; suitesRewritten: number }> {
  const suites = loadSuites();
  checkContentMatchesSuites(suites);
  let suitesRewritten = 0;

  await prisma.$transaction(
    async (tx) => {
      // Move existing ordinals out of the way so reordering cannot collide with the unique index.
      await tx.$executeRaw`UPDATE "problem" SET "ordinal" = "ordinal" + 1000000`;

      for (const [ordinal, content] of PROBLEMS.entries()) {
        const suite = suites.get(content.slug)!;
        const data = {
          ordinal,
          title: content.title,
          topic: content.topic,
          difficulty: content.difficulty,
          estimatedMinutes: content.estimatedMinutes,
          summary: content.summary,
          statement: content.statement,
          constraints: content.constraints,
          hints: content.hints,
          starterCode: content.starterCode,
          entryPoint: suite.entryPoint,
          argOrder: suite.argOrder,
          argTypes: suite.argTypes,
          returnType: suite.returnType,
          comparator: suite.comparator,
          timeLimitMs: suite.timeLimitMs,
          memoryLimitMb: suite.memoryLimitMb,
          isActive: true,
        };
        const existing = await tx.problem.findUnique({
          where: { slug: content.slug },
          select: { id: true, suiteHash: true, _count: { select: { testCases: true } } },
        });
        const expectedCount = suite.samples.length + suite.hidden.length;
        const problem = await tx.problem.upsert({
          where: { slug: content.slug },
          create: { slug: content.slug, ...data, suiteHash: suite.suiteHash },
          update: { ...data, suiteHash: suite.suiteHash },
          select: { id: true },
        });
        await tx.judgeSuite.createMany({
          data: [{ hash: suite.suiteHash, problemId: problem.id, payload: suite }],
          skipDuplicates: true,
        });
        if (existing && existing.suiteHash === suite.suiteHash && existing._count.testCases === expectedCount) continue;

        suitesRewritten += 1;
        await tx.testCase.deleteMany({ where: { problemId: problem.id } });
        await tx.testCase.createMany({
          data: [
            ...suite.samples.map((sample, i) => ({
              problemId: problem.id,
              ordinal: i,
              isSample: true,
              args: sample.args,
              expected: sample.expected as Prisma.InputJsonValue,
              displayInput: sample.displayInput,
              displayExpected: sample.displayExpected,
              explanation: content.sampleTests[i].explanation ?? null,
            })),
            ...suite.hidden.map((hidden, i) => ({
              problemId: problem.id,
              ordinal: suite.samples.length + i,
              isSample: false,
              args: hidden.args,
              expected: hidden.expected as Prisma.InputJsonValue,
            })),
          ],
        });
      }

      // Problems removed from content are retired, not deleted, so history and progress keep their references.
      const retired = await tx.problem.findMany({
        where: { slug: { notIn: PROBLEMS.map((p) => p.slug) } },
        select: { id: true },
        orderBy: { ordinal: "asc" },
      });
      for (const [i, problem] of retired.entries()) {
        await tx.problem.update({ where: { id: problem.id }, data: { isActive: false, ordinal: PROBLEMS.length + i } });
      }
    },
    { timeout: 120_000 },
  );

  return { upserted: PROBLEMS.length, suitesRewritten };
}
