import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import type { ApiErrorBody, MeDTO } from "@/types/api";
import { Client, resetUsers } from "../helpers/client";

beforeEach(resetUsers);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("sign-up and session", () => {
  it("creates a user with a default profile and returns it from /api/v1/me", async () => {
    const ada = new Client();
    expect((await ada.signUp("Ada_Dev")).status).toBe(200);

    const response = await ada.getMe();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const me = (await response.json()) as MeDTO;
    expect(me).toMatchObject({
      handle: "ada_dev",
      displayName: "Player Ada_Dev",
      avatarColor: "lime",
      showRating: true,
      rating: 1200,
      tier: "Bronze",
    });
  });

  it("requires a session", async () => {
    const response = await new Client().getMe();
    expect(response.status).toBe(401);
    const body = (await response.json()) as ApiErrorBody;
    expect(body.error.code).toBe("unauthenticated");
    expect(body.error.requestId).toBe(response.headers.get("x-request-id"));
  });

  it("rejects duplicate and invalid handles", async () => {
    await new Client().signUp("taken");
    const duplicate = await new Client().signUp("TAKEN", { email: "other@example.test" });
    expect(duplicate.status).toBe(400);
    expect((await new Client().signUp("admin")).status).toBe(400);
    expect((await new Client().signUp("no spaces")).status).toBe(400);
    expect(await prisma.user.count()).toBe(1);
  });

  it("signs out and invalidates the session", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    expect((await ada.auth("/sign-out")).status).toBe(200);
    expect((await ada.getMe()).status).toBe(401);
  });

  it("signs back in with the right password only", async () => {
    await new Client().signUp("ada");
    const wrong = await new Client().auth("/sign-in/email", { email: "ada@example.test", password: "not the password" });
    expect(wrong.status).toBe(401);
    const back = new Client();
    expect((await back.auth("/sign-in/email", { email: "ada@example.test", password: "correct horse battery" })).status).toBe(200);
    expect((await back.getMe()).status).toBe(200);
  });

  it("rate-limits repeated sign-in attempts from one IP", async () => {
    const attacker = new Client();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 12; attempt++) {
      statuses.push((await attacker.auth("/sign-in/email", { email: "x@example.test", password: "wrong password" })).status);
    }
    expect(statuses).toContain(429);
  });

  it("does not let clients change their handle through the auth API", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    const attempt = await ada.auth("/update-user", { handle: "hijack", name: "Ada" });
    expect(attempt.status).toBe(400);
    const me = (await (await ada.getMe()).json()) as MeDTO;
    expect(me).toMatchObject({ handle: "ada", displayName: "Player ada" });
    expect((await ada.auth("/update-user", { name: "Ada" })).status).toBe(200);
    expect(((await (await ada.getMe()).json()) as MeDTO).displayName).toBe("Ada");
  });
});

describe("PATCH /api/v1/me", () => {
  it("updates only the caller's own profile", async () => {
    const ada = new Client();
    const bob = new Client();
    await ada.signUp("ada");
    await bob.signUp("bob");

    const response = await ada.patchMe({ displayName: "  Countess ", avatarColor: "sky", showRating: false });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ handle: "ada", displayName: "Countess", avatarColor: "sky", showRating: false });

    const bobMe = (await (await bob.getMe()).json()) as MeDTO;
    expect(bobMe).toMatchObject({ handle: "bob", displayName: "Player bob", avatarColor: "lime", showRating: true });
  });

  it("rejects server-owned and unknown fields", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    for (const body of [{ rating: 3000 }, { userId: "someone-else" }, { handle: "new" }, { displayName: "" }]) {
      const response = await ada.patchMe(body);
      expect(response.status).toBe(422);
      expect(((await response.json()) as ApiErrorBody).error.code).toBe("validation_failed");
    }
    expect((await prisma.profile.findFirstOrThrow()).rating).toBe(1200);
  });

  it("rejects cross-origin and missing-origin mutations", async () => {
    const ada = new Client();
    await ada.signUp("ada");
    expect((await ada.patchMe({ showRating: false }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await ada.patchMe({ showRating: false }, { origin: "" })).status).toBe(403);
    expect((await prisma.profile.findFirstOrThrow()).showRating).toBe(true);
  });

  it("rejects unauthenticated, non-JSON, malformed, and oversized bodies", async () => {
    expect((await new Client().patchMe({ showRating: false })).status).toBe(401);
    const ada = new Client();
    await ada.signUp("ada");
    expect((await ada.patchMe("showRating=false", { contentType: "application/x-www-form-urlencoded" })).status).toBe(415);
    expect((await ada.patchMe("{not json")).status).toBe(400);
    expect((await ada.patchMe({ displayName: "x".repeat(20_000) })).status).toBe(413);
  });
});
