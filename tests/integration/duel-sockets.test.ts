import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { io, type Socket } from "socket.io-client";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createScheduledTournament } from "@/server/services/admin-tournaments";
import { registerTournament } from "@/server/services/tournaments";
import type { TournamentDTO } from "@/lib/validation/tournament";
import { startRealtime } from "../../services/realtime/server";
import { enqueueRanked } from "@/server/services/ranked-queue";
import { createRoom, joinRoom, getDuel } from "@/server/services/duels";
import { prisma } from "@/server/db/client";
import { Client, ORIGIN, resetUsers } from "../helpers/client";
import type { DuelDTO } from "@/lib/validation/duel";
let service: Awaited<ReturnType<typeof startRealtime>> | undefined;
const sockets: Socket[] = [];
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function event<T>(socket: Socket, name: string, timeout = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const handler = (value: T) => { clearTimeout(timer); resolve(value); };
    const timer = setTimeout(() => { socket.off(name, handler); reject(new Error("Socket event timeout: " + name)); }, timeout);
    socket.once(name, handler);
  });
}
function socketFor(client?: Client, origin = ORIGIN) {
  const socket = io("http://127.0.0.1:" + service!.port, { transports: ["websocket"], reconnection: false, autoConnect: false,
    extraHeaders: { origin, ...(client ? { cookie: client.headers().get("cookie") ?? "" } : {}) } });
  sockets.push(socket); return socket;
}
async function connect(client: Client) { const s = socketFor(client); const ready = event(s, "connect"); s.connect(); await ready; return s; }
async function subscribe(socket: Socket, id: string) { const snapshot = event<DuelDTO>(socket, "match_snapshot"); socket.emit("subscribe", id); return snapshot; }
async function setupPlayers() {
  const ada = new Client(), bob = new Client();
  await ada.signUp("ada"); await bob.signUp("bob");
  const a = (await prisma.user.findUniqueOrThrow({ where: { handle: "ada" } })).id;
  const b = (await prisma.user.findUniqueOrThrow({ where: { handle: "bob" } })).id;
  const { id } = await createRoom(a, { difficulty: "Easy", idempotencyKey: randomUUID() });
  await joinRoom(b, (await getDuel(a, id)).inviteCode!);
  return { ada, bob, a, b, id };
}
beforeEach(async () => {
  await resetUsers();
  const control = { enabled: true, runtimeVersion: "test-runtime", policyVersion: "test-policy", heartbeatAt: new Date() };
  await prisma.judgeControl.upsert({ where: { id: "local" }, create: { id: "local", ...control }, update: control });
  service = await startRealtime(0);
});
afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.disconnect();
  await pause(50);
  await service?.stop(); service = undefined;
});
describe("actual authenticated Socket.IO connections (controlled judge health)", () => {
  it("loads outside Next with the real react-server condition", () => {
    const result = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "--input-type=module", "-e",
      "await import('./services/realtime/server.ts')"], { env: process.env, windowsHide: true, stdio: "pipe", timeout: 10_000 });
    expect(result.status, "Standalone import must not pull in Next navigation or browser React APIs").toBe(0);
  });
  it("rejects absent sessions, other origins and non-member subscriptions", async () => {
    const { ada, id } = await setupPlayers();
    for (const denied of [socketFor(), socketFor(ada, "https://evil.test")]) {
      const error = event<Error>(denied, "connect_error");
      denied.connect(); expect(await error).toBeInstanceOf(Error);
      expect(denied.connected).toBe(false);
    }
    const outsider = new Client(); await outsider.signUp("carol");
    const socket = await connect(outsider);
    const denied = event<{ message: string }>(socket, "duel_error");
    socket.emit("subscribe", id);
    expect((await denied).message).toContain("unavailable");
    const dave=new Client();await dave.signUp("dave");
    const user=(await prisma.user.findUniqueOrThrow({where:{handle:"dave"}})).id;
    const session=(await prisma.session.findFirstOrThrow({where:{userId:user}})).id;
    const ticket=await enqueueRanked(user,session,"Easy",randomUUID());
    const forbiddenQueue=event<{message:string}>(socket,"duel_error");
    socket.emit("watch_queue",ticket.id);
    expect((await forbiddenQueue).message).toContain("unavailable");
  });
  it("delivers both perspectives, handles multiple tabs, reconnects and rechecks revoked sessions", async () => {
    const { ada, bob, a, b, id } = await setupPlayers();
    const one = await connect(ada), two = await connect(bob);
    const first = await subscribe(one, id), second = await subscribe(two, id);
    expect(first.startsAt).toBe(second.startsAt);
    expect(first.deadlineAt).toBe(second.deadlineAt);
    expect(first.participants.find((p) => p.isYou)?.userId).toBe(a);
    expect(second.participants.find((p) => p.isYou)?.userId).toBe(b);
    expect(JSON.stringify(second)).not.toMatch(/email|source|suiteHash|runtimeVersion/);
    const tab = await connect(bob); await subscribe(tab, id);
    two.disconnect(); await pause(150);
    expect((await getDuel(a, id)).participants.find((p) => p.userId === b)?.connected).toBe(true);
    tab.disconnect(); await pause(150);
    expect((await getDuel(a, id)).participants.find((p) => p.userId === b)?.connected).toBe(false);
    const again = await connect(bob); const snapshot = await subscribe(again, id);
    expect(snapshot.deadlineAt).toBe(first.deadlineAt);
    expect(snapshot.sequence).toBeGreaterThan(first.sequence);
    const disconnected = event(one, "disconnect");
    await prisma.session.deleteMany({ where: { userId: a } });
    await disconnected;
    expect(one.connected).toBe(false);
  });
  it("streams public brackets with viewer-specific registration and no private match links",async()=>{
    const {ada,bob,a}=await setupPlayers();
    const id=randomUUID();
    await createScheduledTournament({id,name:"Socket tournament",difficulty:"Easy",startsAt:new Date(Date.now()+120_000).toISOString()});
    await registerTournament(a,id);
    const one=await connect(ada),two=await connect(bob);
    const mine=event<TournamentDTO>(one,"tournament_snapshot");one.emit("watch_tournament",id);
    const other=event<TournamentDTO>(two,"tournament_snapshot");two.emit("watch_tournament",id);
    expect((await mine).registration?.status).toBe("registered");
    const view=await other;expect(view.registration).toBeNull();expect(view.matches.every(m=>m.duelId===null)).toBe(true);
    expect(JSON.stringify(view)).not.toMatch(/email|source|sessionId|suiteHash|userId/);
  });
  it("bounds connections per account and disconnects packet floods", async () => {
    const { ada } = await setupPlayers();
    for (let i = 0; i < 4; i++) await connect(ada);
    const fifth = socketFor(ada); const rejected = event<Error>(fifth, "connect_error");
    fifth.connect(); expect((await rejected).message).toContain("Too many");
    const flooded = sockets[0]; const dropped = event(flooded, "disconnect");
    for (let i = 0; i < 40; i++) flooded.emit("unused_event");
    await dropped; expect(flooded.connected).toBe(false);
  });
});
