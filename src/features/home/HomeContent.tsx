"use client";
import { useEffect, useState } from "react";
import type { HomeDTO } from "@/lib/validation/insights";
import { HomeHero } from "./HomeHero";
import { HomePreviews } from "./HomePreviews";
export function HomeContent() {
  const [data, setData] = useState<HomeDTO | null>(null), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/v1/home", { cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error("Home overview unavailable.");
      return response.json() as Promise<HomeDTO>;
    }).then(value => { if (!cancelled) { setData(value); setError(""); } })
      .catch(() => { if (!cancelled) setError("Could not load the problems and tournaments. Please try again."); });
    return () => { cancelled = true; };
  }, [revision]);
  return <>
    <HomeHero overview={data} failed={!!error} />
    {error ? <p role="alert" className="mx-auto w-full max-w-7xl px-4 pt-6 text-sm">{error} <button className="font-bold underline" onClick={() => setRevision(n => n+1)}>Retry</button></p> : null}
    <HomePreviews overview={data} failed={!!error} />
  </>;
}
