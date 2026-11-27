import { createServer } from "node:http";
import { Server, type Socket } from "socket.io";
import pg from "pg";
import { auth } from "../../src/server/auth/auth";
import { env } from "../../src/server/env";
import { getDuel, heartbeatRealtime, setPresence, sweepDuels } from "../../src/server/services/duels";
import { duelIdSchema } from "../../src/lib/validation/duel";
import { getQueue,matchRankedQueue } from "../../src/server/services/ranked-queue";
import { sweepTournaments } from "../../src/server/services/tournament-engine";
import { getTournament } from "../../src/server/services/tournament-queries";
import { prisma } from "../../src/server/db/client";

export async function startRealtime(port = 3001) {
  const slot = new pg.Client({ connectionString: env.DATABASE_URL });
  await slot.connect();
  const { rows } = await slot.query("SELECT pg_try_advisory_lock(739421, 4) AS acquired");
  if (!rows[0].acquired) { await slot.end(); throw new Error("Realtime service already running for this database."); }
  const origin = new URL(env.BETTER_AUTH_URL).origin;
  const http = createServer((_req, res) => { res.writeHead(404, { "cache-control": "no-store" }); res.end(); });
  const attempts = new Map<string, { at: number; count: number }>();
  const reservations = new Map<string, number>();
  const io = new Server(http, { transports: ["websocket"], cors: { origin, credentials: true },
    maxHttpBufferSize: 4096, pingInterval: 5000, pingTimeout: 5000, connectTimeout: 5000,
    allowRequest(req, callback) {
      if (io.engine.clientsCount >= 512) return callback("Busy", false);
      if (req.headers.origin !== origin) return callback("Origin rejected", false);
      const key = req.socket.remoteAddress ?? "unknown";
      const now = Date.now();
      for (const [ip, value] of attempts) if (now - value.at > 60_000) attempts.delete(ip);
      const old = attempts.get(key);
      if (!old && attempts.size >= 500) return callback("Busy", false);
      const bucket = old ?? { at: now, count: 0 };
      bucket.count++;
      attempts.set(key, bucket);
      callback(null, bucket.count <= 120);
    },
  });
  const connections = new Map<string, { socket: Socket; userId: string; headers: Headers; duelId?: string; queueId?: string; tournamentId?: string }>();
  function hasOther(userId: string, duelId: string, socketId: string) {
    return [...connections.values()].some((c) => c.socket.id !== socketId && c.userId === userId && c.duelId === duelId);
  }
  async function leave(c: { socket: Socket; userId: string; duelId?: string }) {
    if (c.duelId && !hasOther(c.userId, c.duelId, c.socket.id)) await setPresence(c.userId, c.duelId, false).catch(() => {});
  }
  io.use(async (socket, next) => {
    try {
      const headers = new Headers();
      if (socket.request.headers.cookie) headers.set("cookie", socket.request.headers.cookie);
      const session = await auth.api.getSession({ headers });
      if (!session) return next(new Error("Sign in to connect."));
      const count = reservations.get(session.user.id) ?? 0;
      if (count >= 4) return next(new Error("Too many connections."));
      reservations.set(session.user.id, count + 1);
      socket.conn.once("close", () => {
        const remaining = (reservations.get(session.user.id) ?? 1) - 1;
        if (remaining) reservations.set(session.user.id, remaining); else reservations.delete(session.user.id);
      });
      socket.data.userId = session.user.id;
      socket.data.headers = headers;
      next();
    } catch { next(new Error("Session unavailable.")); }
  });
  io.on("connection", (socket) => {
    const c = { socket, userId: socket.data.userId as string, headers: socket.data.headers as Headers, duelId: undefined as string | undefined, queueId: undefined as string | undefined, tournamentId: undefined as string | undefined };
    connections.set(socket.id, c);
    let packetWindow = Date.now(), packetCount = 0;
    socket.use((_packet, next) => {
      if (Date.now() - packetWindow >= 10_000) { packetWindow = Date.now(); packetCount = 0; }
      if (++packetCount > 30) { socket.disconnect(true); return; }
      next();
    });
    let subscribing = false;
    let last = 0;
    socket.on("subscribe", async (raw: unknown) => {
      if (subscribing || Date.now() - last < 500) return;
      subscribing = true; last = Date.now();
      try {
        const id = duelIdSchema.parse(raw);
        const session = await auth.api.getSession({ headers: c.headers });
        if (session?.user.id !== c.userId) { socket.disconnect(true); return; }
        await getDuel(c.userId, id); // Membership before any presence write or emission.
        if (!socket.connected) return;
        if (c.duelId !== id) { await leave(c); c.duelId = id; }
        await setPresence(c.userId, id, true);
        if (socket.connected) socket.emit("match_snapshot", await getDuel(c.userId, id));
      } catch { if (socket.connected) socket.emit("duel_error", { message: "Room unavailable. Refresh your session or invite." }); }
      finally { subscribing = false; }
    });
    socket.on("watch_queue", async (raw:unknown) => {
      try {
        const id=duelIdSchema.parse(raw);
        const session=await auth.api.getSession({headers:c.headers});
        if(session?.user.id!==c.userId){socket.disconnect(true);return;}
        const snapshot=await getQueue(c.userId,id);
        if(socket.connected){c.queueId=id;socket.emit("queue_snapshot",snapshot);}
      } catch { if(socket.connected)socket.emit("duel_error",{message:"Queue unavailable."}); }
    });
    socket.on("watch_tournament",async(raw:unknown)=>{
      try{
        const id=duelIdSchema.parse(raw),session=await auth.api.getSession({headers:c.headers});
        if(session?.user.id!==c.userId){socket.disconnect(true);return;}
        const snapshot=await getTournament(c.userId,id);
        if(socket.connected){c.tournamentId=id;socket.emit("tournament_snapshot",snapshot);}
      }catch{if(socket.connected)socket.emit("duel_error",{message:"Tournament unavailable."});}
    });
    socket.on("disconnect", () => {
      connections.delete(socket.id);
      void leave(c);
    });
  });
  await heartbeatRealtime();
  let busy: Promise<void> | undefined;
  let stopped = false;
  async function tick() {
    await heartbeatRealtime();
    await sweepDuels();
    await sweepTournaments();
    await matchRankedQueue();
    for (const c of connections.values()) {
      const session = await auth.api.getSession({ headers: c.headers });
      if (session?.user.id !== c.userId) { c.socket.disconnect(true); continue; }
      if(c.queueId) {
        try { const queue=await getQueue(c.userId,c.queueId); if(c.socket.connected)c.socket.emit("queue_snapshot",queue); }
        catch { c.queueId=undefined; }
      }
      if(c.tournamentId){
        try{const snapshot=await getTournament(c.userId,c.tournamentId);if(c.socket.connected)c.socket.emit("tournament_snapshot",snapshot);}
        catch{c.tournamentId=undefined;}
      }
      if (!c.duelId) continue;
      try {
        await setPresence(c.userId, c.duelId, true);
        const snapshot = await getDuel(c.userId, c.duelId);
        if (c.socket.connected) c.socket.emit("match_snapshot", snapshot);
      } catch { c.socket.emit("duel_error", { message: "Room unavailable." }); c.duelId = undefined; }
    }
  }
  const timer = setInterval(() => {
    if (stopped || busy) return;
    busy = tick().catch(() => {
      // No raw errors: cookies and database diagnostics must never reach logs.
      console.error("[realtime] tick failed; admission expires if health cannot recover");
      io.disconnectSockets(true);
    }).finally(() => { busy = undefined; });
  }, 2000);
  let closing: Promise<void> | undefined;
  function stop(): Promise<void> {
    closing ??= (async () => {
      stopped = true; clearInterval(timer); await busy;
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await slot.end().catch(() => {});
    })();
    return closing;
  }
  slot.on("error", () => {
    console.error("[realtime] database execution slot lost; closing connections");
    void stop();
  });
  try {
    await new Promise<void>((resolve, reject) => { http.once("error", reject); http.listen(port, "127.0.0.1", resolve); });
  } catch (error) { await stop(); throw error; }
  const address = http.address();
  return {
    port: typeof address === "object" && address ? address.port : port,
    stop,
  };
}
export async function main() {
  const service = await startRealtime();
  console.log("[realtime] duels and unranked tournaments at 127.0.0.1:" + service.port);
  let stopping = false;
  const stop = async () => { if (stopping) return; stopping = true; await service.stop(); await prisma.$disconnect(); };
  process.once("SIGINT", () => void stop());
  process.once("SIGTERM", () => void stop());
}
