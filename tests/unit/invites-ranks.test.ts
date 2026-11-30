import { describe, expect, it } from "vitest";
import { parseInviteCode } from "@/lib/invites";
import { tierFor, tierBounds, RANK_TIERS } from "@/lib/rank";
import { rankingsSchema } from "@/lib/validation/competition";
const code = "0123456789abcdef0123456789abcdef";
describe("private invite paste regression", () => {
  it("accepts copied codes with whitespace or uppercase", () => {
    expect(parseInviteCode(code)).toBe(code);
    expect(parseInviteCode("  " + code.toUpperCase() + "\n")).toBe(code);
  });
  it("accepts old full links without truncation, including long query strings", () => {
    expect(parseInviteCode("http://localhost:3000/duel?invite="+code)).toBe(code);
    expect(parseInviteCode("/duel?padding="+"x".repeat(10000)+"&invite="+code)).toBe(code);
  });
  it.each(["", "x".repeat(10000), code.slice(1), code+"a",
    "javascript:alert(1)", "https://example.test/other?invite="+code,
    "/duel?invite="+code+"&invite="+code])("rejects malformed paste %# without an oversized API request", value => {
    expect(parseInviteCode(value)).toBeNull();
  });
});
describe("expanded rank ladder", () => {
  it.each([
    [0,"Bronze 1"], [99,"Bronze 1"], [100,"Bronze 2"], [200,"Bronze 3"],
    [299,"Bronze 3"], [300,"Silver 1"], [599,"Silver 3"], [600,"Gold 1"],
    [900,"Platinum 1"], [1200,"Sapphire 1"], [1500,"Obsidian 1"], [1800,"Zenith 1"],
    [2000,"Zenith 3"], [2147483647,"Zenith 3"],
  ] as const)("maps %i to %s", (rating,tier) => expect(tierFor(rating)).toBe(tier));
  it("validates all twenty-one filters and makes the top division open-ended", () => {
    expect(new Set(RANK_TIERS).size).toBe(21);
    for (const tier of RANK_TIERS) expect(rankingsSchema.parse({tier}).tier).toBe(tier);
    expect(tierBounds("Silver 2")).toEqual([400,499]);
    expect(tierBounds("Zenith 3")).toEqual([2000,2147483647]);
    expect(rankingsSchema.safeParse({tier:"Radiant"}).success).toBe(false);
  });
});
