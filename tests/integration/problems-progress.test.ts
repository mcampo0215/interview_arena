import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as getProgress } from "@/app/api/v1/me/progress/route";
import { GET as getProblem } from "@/app/api/v1/problems/[slug]/route";
import { GET as listProblems } from "@/app/api/v1/problems/route";
import { PROBLEMS } from "@/data/problems";
import { prisma } from "@/server/db/client";
import { recordJudgedSubmit } from "@/server/services/progress";
import type { ApiErrorBody, ProblemDTO, ProblemListDTO, ProgressDTO } from "@/types/api";
import { seedProblems } from "../../prisma/problem-seed";
import { Client, ORIGIN, resetUsers } from "../helpers/client";

beforeEach(resetUsers);

afterAll(async () => {
  await prisma.$disconnect();
});

const list = (query = "") => listProblems(new Request(`${ORIGIN}/api/v1/problems${query}`));
const detail = (slug: string) =>
  getProblem(new Request(`${ORIGIN}/api/v1/problems/${encodeURIComponent(slug)}`), { params: Promise.resolve({ slug }) });

async function problemId(slug: string) {
  return (await prisma.problem.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;
}

async function judgedFixture(userId: string, problemId: string, id: string) {
  const problem = await prisma.problem.findUniqueOrThrow({ where: { id: problemId } });
  await prisma.submission.create({ data: { id, userId, problemId, suiteHash: problem.suiteHash,
    mode: "submit", idempotencyKey: id, requestHash: id, runtimeVersion: "fixture", policyVersion: "fixture",
    status: "done", verdict: "accepted", finishedAt: new Date() } });
}

describe("catalog seed", () => {
  it("stores all 18 problems in authored order with sample and hidden cases", async () => {
    const problems = await prisma.problem.findMany({ orderBy: { ordinal: "asc" }, select: { slug: true } });
    expect(problems.map((p) => p.slug)).toEqual(PROBLEMS.map((p) => p.slug));
    expect(await prisma.testCase.count({ where: { isSample: true } })).toBe(36);
    expect(await prisma.testCase.count({ where: { isSample: false } })).toBeGreaterThan(18 * 20);
  });

  it("is idempotent", async () => {
    const before = await prisma.testCase.count();
    expect(await seedProblems(prisma)).toEqual({ upserted: 18, suitesRewritten: 0 });
    expect(await prisma.testCase.count()).toBe(before);
  });
});

describe("GET /api/v1/problems", () => {
  it("returns the public catalog in order with cacheable headers and only summary fields", async () => {
    const response = await list();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("public");
    const body = (await response.json()) as ProblemListDTO;
    expect(body.nextCursor).toBeNull();
    expect(body.items.map((p) => p.slug)).toEqual(PROBLEMS.map((p) => p.slug));
    for (const item of body.items) {
      expect(Object.keys(item).sort()).toEqual(["difficulty", "estimatedMinutes", "slug", "summary", "title", "topic"]);
    }
  });

  it("filters by topic, difficulty, and keyword", async () => {
    const trees = (await (await list("?topic=Trees")).json()) as ProblemListDTO;
    expect(trees.items.map((p) => p.slug)).toEqual(["tree-level-averages", "lowest-shared-ancestor-bst"]);
    const hard = (await (await list("?difficulty=Hard")).json()) as ProblemListDTO;
    expect(hard.items).toHaveLength(PROBLEMS.filter((p) => p.difficulty === "Hard").length);
    const keyword = (await (await list("?q=BRACKET")).json()) as ProblemListDTO;
    expect(keyword.items.map((p) => p.slug)).toEqual(["balanced-bracket-runs"]);
    const none = (await (await list("?topic=Graphs&difficulty=Easy")).json()) as ProblemListDTO;
    expect(none.items).toEqual([]);
  });

  it("paginates with opaque cursors without gaps or duplicates", async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const body: ProblemListDTO = await (await list(`?limit=5${cursor ? `&cursor=${cursor}` : ""}`)).json();
      expect(body.items.length).toBeLessThanOrEqual(5);
      seen.push(...body.items.map((p) => p.slug));
      cursor = body.nextCursor;
    } while (cursor);
    expect(seen).toEqual(PROBLEMS.map((p) => p.slug));
  });

  it.each(["?topic=Sorting", "?limit=0", "?limit=500", "?page=2", "?cursor=bm9wZQ", "?topic=Trees&topic=Graphs"])(
    "rejects %s with 422",
    async (query) => {
      const response = await list(query);
      expect(response.status).toBe(422);
      expect(((await response.json()) as ApiErrorBody).error.code).toBe("validation_failed");
    },
  );
});

describe("GET /api/v1/problems/:slug", () => {
  it.each(PROBLEMS.map((p) => p.slug))("serves %s without any hidden test data", async (slug) => {
    const response = await detail(slug);
    expect(response.status).toBe(200);
    const text = await response.text();
    const body = JSON.parse(text) as ProblemDTO;
    const content = PROBLEMS.find((p) => p.slug === slug)!;

    expect(body.sampleTests).toEqual(content.sampleTests);
    expect(body.starterCode).toBe(content.starterCode);
    const hidden = await prisma.testCase.findMany({ where: { problem: { slug }, isSample: false }, select: { args: true } });
    expect(body.hiddenTestCount).toBe(hidden.length);
    expect(hidden.length).toBeGreaterThanOrEqual(20);
    expect(Object.keys(body).sort()).toEqual(
      ["constraints", "difficulty", "estimatedMinutes", "hiddenTestCount", "hints", "sampleTests", "slug", "starterCode", "statement", "summary", "title", "topic"],
    );
    for (const sample of body.sampleTests) {
      expect(Object.keys(sample).every((key) => ["input", "expected", "explanation"].includes(key))).toBe(true);
    }
    for (const { args } of hidden) {
      for (const value of Object.values(args as Record<string, unknown>)) {
        const fingerprint = JSON.stringify(value);
        const isPublic = content.sampleTests.some((s) => s.input.replace(/ /g, "").includes(fingerprint.replace(/ /g, "")));
        if (fingerprint.length >= 12 && !isPublic) expect(text).not.toContain(fingerprint);
      }
    }
  });

  it.each(["no-such-problem", "../etc", "Ticket-Pair-Budget"])("returns 404 for %j", async (slug) => {
    const response = await detail(slug);
    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiErrorBody).error.code).toBe("not_found");
  });
});

describe("GET /api/v1/me/progress", () => {
  const progressOf = (client: Client) => getProgress(client.request("/api/v1/me/progress"));

  it("requires a session", async () => {
    expect((await progressOf(new Client())).status).toBe(401);
  });

  it("starts empty and reflects judged results for the caller only", async () => {
    const ada = new Client();
    const bob = new Client();
    await ada.signUp("ada");
    await bob.signUp("bob");
    const adaId = (await prisma.user.findUniqueOrThrow({ where: { handle: "ada" } })).id;

    expect(((await (await progressOf(ada)).json()) as ProgressDTO).items).toEqual([]);

    const ticket = await problemId("ticket-pair-budget");
    await recordJudgedSubmit(adaId, ticket, { accepted: false });
    await judgedFixture(adaId, ticket, "sub-1");
    await recordJudgedSubmit(adaId, ticket, { accepted: true, submissionId: "sub-1" });
    await recordJudgedSubmit(adaId, ticket, { accepted: false });
    await recordJudgedSubmit(adaId, await problemId("fewest-tokens"), { accepted: false });

    const response = await progressOf(ada);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const items = ((await response.json()) as ProgressDTO).items;
    expect(items.map(({ slug, status, attempts }) => ({ slug, status, attempts }))).toEqual([
      { slug: "ticket-pair-budget", status: "solved", attempts: 3 },
      { slug: "fewest-tokens", status: "attempted", attempts: 1 },
    ]);
    expect(items[0].solvedAt).not.toBeNull();
    expect(items[1].solvedAt).toBeNull();

    expect(((await (await progressOf(bob)).json()) as ProgressDTO).items).toEqual([]);
  });

  it("counts concurrent results exactly and keeps the first solve", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    const adaId = (await prisma.user.findUniqueOrThrow({ where: { handle: "ada" } })).id;
    const ticket = await problemId("ticket-pair-budget");

    for (const i of [0, 3, 6, 9]) await judgedFixture(adaId, ticket, `sub-${i}`);
    await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        recordJudgedSubmit(adaId, ticket, { accepted: i % 3 === 0, submissionId: `sub-${i}` }),
      ),
    );
    const row = await prisma.userProblemProgress.findUniqueOrThrow({ where: { userId_problemId: { userId: adaId, problemId: ticket } } });
    expect(row.attempts).toBe(12);
    expect(row.status).toBe("solved");
    expect(row.bestSubmissionId).toMatch(/^sub-(0|3|6|9)$/);
  });

  it("rejects inconsistent rows at the database level", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    const adaId = (await prisma.user.findUniqueOrThrow({ where: { handle: "ada" } })).id;
    await expect(
      prisma.userProblemProgress.create({
        data: { userId: adaId, problemId: await problemId("fewest-tokens"), status: "solved", solvedAt: null },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.testCase.create({
        data: { problemId: await problemId("fewest-tokens"), ordinal: 999, isSample: false, args: {}, expected: 1, displayInput: "leak" },
      }),
    ).rejects.toThrow();
  });
});
