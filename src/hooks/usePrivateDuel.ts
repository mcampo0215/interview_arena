"use client";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import type { DuelDTO } from "@/lib/validation/duel";
export async function duelRequest<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/v1/duels/" + path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  if (!response.ok) {
    let message = "Could not reach the duel service.";
    try { message = (await response.json()).error?.message ?? message; } catch {}
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
export function usePrivateDuel(userId: string | null) {
  const [room, setRoom] = useState<{ owner: string; id: string } | null>(null);
  const [loaded, setLoaded] = useState<{ owner: string; data: DuelDTO } | null>(null);
  const [error, setError] = useState("");
  const [connection, setConnection] = useState<{ owner: string; id: string; live: boolean } | null>(null);
  const generation = useRef(0);
  const bootstrap = useRef(0);
  const id = room?.owner === userId ? room.id : null;
  const data = loaded?.owner === userId && loaded.data.id === id ? loaded.data : null;
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const version = ++bootstrap.current;
    const requested = new URLSearchParams(window.location.search).get("match");
    void (requested ? duelRequest<DuelDTO>(requested) : duelRequest<DuelDTO | null>("current")).then((snapshot) => {
      if (cancelled || version !== bootstrap.current || !snapshot) return;
      setRoom({ owner: userId, id: snapshot.id });
      setLoaded({ owner: userId, data: snapshot });
    }).catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "Room unavailable."); });
    return () => { cancelled = true; };
  }, [userId]);
  useEffect(() => {
    if (!userId || !id) return;
    const active = ++generation.current;
    let cancelled = false;
    function receive(snapshot: DuelDTO) {
      if (cancelled || active !== generation.current || snapshot.id !== id) return;
      setLoaded((old) => old?.owner === userId && old.data.id === id &&
        (old.data.sequence > snapshot.sequence || old.data.serverTime > snapshot.serverTime) ? old : { owner: userId!, data: snapshot });
      setError("");
    }
    async function refresh() {
      try { receive(await duelRequest<DuelDTO>(id!)); }
      catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Could not refresh the room."); }
    }
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 5000);
    const socket = io("http://localhost:3001", { transports: ["websocket"], withCredentials: true, reconnectionDelayMax: 3000 });
    socket.on("connect", () => { setConnection({ owner: userId, id, live: true }); socket.emit("subscribe", id); void refresh(); });
    socket.on("disconnect", () => setConnection({ owner: userId, id, live: false }));
    socket.on("connect_error", () => setConnection({ owner: userId, id, live: false }));
    socket.on("duel_error", () => { setConnection({ owner: userId, id, live: false }); setError("Live room unavailable. Refresh your session to reconnect."); });
    socket.on("match_snapshot", receive);
    return () => { cancelled = true; clearInterval(timer); socket.disconnect(); };
  }, [userId, id]);
  return {
    data, error, setError, id,
    live: connection?.owner === userId && connection.id === id && connection.live,
    enter(nextId: string) {
      if (!userId) return;
      bootstrap.current++;
      setRoom({ owner: userId, id: nextId });
      setError("");
      window.history.replaceState(null, "", "/duel?match=" + encodeURIComponent(nextId));
    },
    leave() { bootstrap.current++; setRoom(null); setLoaded(null); setError(""); window.history.replaceState(null, "", "/duel"); },
  };
}
