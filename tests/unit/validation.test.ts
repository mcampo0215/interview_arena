import { describe, expect, it } from "vitest";
import {
  displayNameSchema,
  handleSchema,
  passwordSchema,
  safeRedirectPath,
  updateMeSchema,
} from "@/lib/validation/profile";

describe("handleSchema", () => {
  it("normalizes case and whitespace", () => {
    expect(handleSchema.parse("  Ada_Dev ")).toBe("ada_dev");
  });

  it.each(["ab", "a".repeat(21), "has space", "dash-name", "émile"])("rejects %j", (value) => {
    expect(handleSchema.safeParse(value).success).toBe(false);
  });

  it.each(["admin", "You", "bot", "demo"])("rejects reserved handle %j", (value) => {
    expect(handleSchema.safeParse(value).success).toBe(false);
  });
});

describe("displayNameSchema", () => {
  it("trims and accepts 1–24 characters", () => {
    expect(displayNameSchema.parse("  Ada Lovelace ")).toBe("Ada Lovelace");
  });

  it.each(["", "   ", "x".repeat(25), "bad\u0007name"])("rejects %j", (value) => {
    expect(displayNameSchema.safeParse(value).success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("enforces 10–128 characters", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(129)).success).toBe(false);
    expect(passwordSchema.safeParse("long enough pw").success).toBe(true);
  });
});

describe("updateMeSchema", () => {
  it("accepts editable fields", () => {
    expect(updateMeSchema.parse({ displayName: "Ada", avatarColor: "sky", showRating: false })).toEqual({
      displayName: "Ada",
      avatarColor: "sky",
      showRating: false,
    });
  });

  it.each([{ rating: 3000 }, { handle: "new" }, { userId: "x" }, { displayName: "Ada", rating: 1 }])(
    "rejects server-owned field %j",
    (value) => {
      expect(updateMeSchema.safeParse(value).success).toBe(false);
    },
  );

  it("rejects an empty update and unknown colors", () => {
    expect(updateMeSchema.safeParse({}).success).toBe(false);
    expect(updateMeSchema.safeParse({ avatarColor: "red" }).success).toBe(false);
  });
});

describe("safeRedirectPath", () => {
  it.each([
    ["/duel", "/duel"],
    [null, "/profile"],
    ["https://evil.example", "/profile"],
    ["//evil.example", "/profile"],
    ["/\\evil.example", "/profile"],
    ["javascript:alert(1)", "/profile"],
  ])("maps %j to %j", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });
});
