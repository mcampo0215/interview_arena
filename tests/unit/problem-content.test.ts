import { describe, expect, it } from "vitest";
import { checkContentMatchesSuites, loadSuites } from "../../prisma/problem-seed";
import { PROBLEMS } from "@/data/problems";
import { decodeCursor, encodeCursor, problemListQuerySchema, problemSlugSchema } from "@/lib/validation/problems";

const suites = loadSuites();

describe("authored content and judge suites", () => {
  it("cover the same 18 problems and agree on every displayed sample", () => {
    expect(PROBLEMS).toHaveLength(18);
    expect([...suites.keys()].sort()).toEqual(PROBLEMS.map((p) => p.slug).sort());
    expect(() => checkContentMatchesSuites(suites)).not.toThrow();
  });

  it.each(PROBLEMS.map((p) => p.slug))("%s has a substantial hidden suite distinct from its samples", (slug) => {
    const suite = suites.get(slug)!;
    expect(suite.hidden.length).toBeGreaterThanOrEqual(20);
    const sampleArgs = new Set(suite.samples.map((s) => JSON.stringify(s.args)));
    const hiddenArgs = suite.hidden.map((h) => JSON.stringify(h.args));
    expect(hiddenArgs.some((args) => sampleArgs.has(args))).toBe(false);
    expect(new Set(hiddenArgs).size).toBe(hiddenArgs.length);
    for (const test of [...suite.samples, ...suite.hidden]) expect(Object.keys(test.args)).toEqual(suite.argOrder);
  });

  it("uses the special comparators the statements require", () => {
    expect(suites.get("ticket-pair-budget")!.comparator).toEqual({ type: "ticket_pair" });
    expect(suites.get("tree-level-averages")!.comparator).toMatchObject({ type: "float_list" });
    expect(suites.get("tree-level-averages")!.argTypes).toEqual({ root: "tree" });
    expect(suites.get("lowest-shared-ancestor-bst")!.returnType).toBe("node_or_int");
  });
});

describe("problem query validation", () => {
  it("round-trips cursors and rejects forged ones", () => {
    expect(decodeCursor(encodeCursor(7))).toBe(7);
    expect(decodeCursor("bm9wZQ")).toBeNull();
  });

  it.each([{ topic: "Sorting" }, { difficulty: "Expert" }, { limit: "0" }, { limit: "51" }, { q: "x".repeat(65) }, { page: "2" }])(
    "rejects %j",
    (query) => {
      expect(problemListQuerySchema.safeParse(query).success).toBe(false);
    },
  );

  it.each(["../etc/passwd", "Ticket-Pair", "a--b", "", "x".repeat(81)])("rejects slug %j", (slug) => {
    expect(problemSlugSchema.safeParse(slug).success).toBe(false);
  });
});
