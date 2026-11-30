"use client";

import { Flame, Search, Snowflake } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { RankEmblem } from "@/components/ui/RankEmblem";

import { cn } from "@/lib/cn";
import { tierFor, RANK_TIERS } from "@/lib/rank";
import type { LeaderboardEntry, RankTier } from "@/types";

export type TierFilter = "all" | RankTier;
export type SortKey = "rating" | "wins" | "streak" | "winrate";

const TIER_OPTIONS: readonly { value: TierFilter; label: string }[] = [{ value: "all", label: "All tiers" }, ...RANK_TIERS.map(tier => ({ value: tier, label: tier }))];

const SORT_LABEL: Record<SortKey, string> = {
  rating: "Rating",
  wins: "Wins",
  streak: "Current streak",
  winrate: "Win rate",
};

const winRate = (entry: LeaderboardEntry) => entry.wins / Math.max(1, entry.wins + entry.losses + (entry.draws ?? 0));

function Streak({ value }: { value: number }) {
  if (value === 0) return <span className="text-muted">—</span>;
  const hot = value > 0;
  return (
    <span className={cn("inline-flex items-center gap-1 font-mono font-bold", hot ? "text-ink" : "text-muted")}>
      {hot ? <Flame aria-hidden="true" className="size-3.5 fill-lime text-ink" /> : <Snowflake aria-hidden="true" className="size-3.5" />}
      <span className="sr-only">{hot ? `${value} win streak` : `${-value} loss streak`}</span>
      <span aria-hidden="true">{hot ? `W${value}` : `L${-value}`}</span>
    </span>
  );
}

export interface RemoteLeaderboard {
  query:string;tier:TierFilter;sort:SortKey;total:number;loading:boolean;error:string;more:boolean;
  onQuery:(v:string)=>void;onTier:(v:TierFilter)=>void;onSort:(v:SortKey)=>void;loadMore:()=>void;
}
export function Leaderboard({ entries, remote }: { entries: readonly LeaderboardEntry[]; remote?:RemoteLeaderboard }) {
  const [localQuery, setLocalQuery] = useState("");
  const [localTier, setLocalTier] = useState<TierFilter>("all");
  const [localSort, setLocalSort] = useState<SortKey>("rating");
  const query=remote?.query??localQuery, tier=remote?.tier??localTier, sort=remote?.sort??localSort;
  const setQuery=remote?.onQuery??setLocalQuery, setTier=remote?.onTier??setLocalTier, setSort=remote?.onSort??setLocalSort;
  const searchId = useId();
  const sortId = useId();
  const tierId = useId();

  // Rank is always the rating position, regardless of filters or sort.
  const ranked = useMemo(
    () => [...entries].sort((a, b) => b.rating - a.rating).map((entry, index) => ({ ...entry, rank: remote ? entry.rank ?? index+1 : index + 1, tier: tierFor(entry.rating) })),
    [entries,remote],
  );

  const visible = useMemo(() => {
    if(remote) return ranked;
    const needle = query.trim().toLowerCase();
    const rows = ranked.filter((row) => (!needle || row.handle.includes(needle)) && (tier === "all" || row.tier === tier));
    const by: Record<SortKey, (a: (typeof rows)[number], b: (typeof rows)[number]) => number> = {
      rating: (a, b) => b.rating - a.rating,
      wins: (a, b) => b.wins - a.wins,
      streak: (a, b) => b.streak - a.streak,
      winrate: (a, b) => winRate(b) - winRate(a),
    };
    return [...rows].sort(by[sort]);
  }, [ranked, query, tier, sort, remote]);

  const podium = ranked.slice(0, 3);

  return (
    <div className="space-y-10">
      <ol aria-label="Leading players in this view" className="grid gap-4 sm:grid-cols-3">
        {podium.map((row) => (
          <li
            key={row.handle}
            className={cn(
              "flex items-center gap-4 rounded-3xl border-2 p-5",
              row.rank === 1 ? "theme-light border-ink bg-ink text-paper shadow-[6px_6px_0_0_var(--color-lime)] dark:border-white/10" : "border-ink/15",
            )}
          >
            <span className={cn("font-display text-5xl leading-none", row.rank === 1 && "text-lime")}>{row.rank}</span>
            <div className="min-w-0">
              <p className="truncate font-display text-xl uppercase">{row.handle}</p>
              <p className={cn("font-mono text-xs", row.rank === 1 ? "text-paper/60" : "text-muted")}>
                {row.tier} · {row.rating}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative lg:w-80">
          <label htmlFor={searchId} className="sr-only">
            Search players
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search handle"
            className="h-11 w-full rounded-full border-2 border-ink/15 bg-paper pl-10 pr-4 text-sm font-semibold placeholder:text-muted hover:border-ink/40 focus-visible:border-ink"
          />
        </div>
        <div className="flex items-center gap-2"><label htmlFor={tierId} className="text-xs font-bold uppercase tracking-wider text-muted">Tier</label><select id={tierId} value={tier} onChange={event => setTier(event.target.value as TierFilter)} className="h-11 min-w-0 rounded-full border-2 border-ink/15 bg-paper px-4 text-sm font-semibold hover:border-ink/40">{TIER_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></div>
        <div className="flex items-center gap-2">
          <label htmlFor={sortId} className="text-xs font-bold uppercase tracking-wider text-muted">
            Sort
          </label>
          <select
            id={sortId}
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="h-11 rounded-full border-2 border-ink/15 bg-paper px-4 text-sm font-semibold hover:border-ink/40"
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABEL[key]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p role="status" className="font-mono text-sm font-semibold">
        {remote?.loading ? "Loading · " : ""}Showing {visible.length} of {remote?.total ?? ranked.length} {remote ? "ranked players" : "demo players"}
      </p>

      {remote?.error ? <p role="alert">{remote.error}</p> : null}
      {visible.length === 0 ? (
        <div className="grid place-items-center gap-3 rounded-3xl border-2 border-dashed border-ink/20 px-6 py-14 text-center">
          <p className="font-display text-2xl uppercase">No players match</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setTier("all");
            }}
            className="rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-paper"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{remote ? "Ranked leaderboard" : "Demo leaderboard"}</caption>
            <thead className="bg-paper-deep font-mono text-[11px] uppercase tracking-widest text-muted">
              <tr>
                <th scope="col" className="w-14 px-4 py-3">Rank</th>
                <th scope="col" className="px-2 py-3">Player</th>
                <th scope="col" className="px-2 py-3 text-right">Rating</th>
                <th scope="col" className="hidden px-2 py-3 text-right sm:table-cell">W–L</th>
                <th scope="col" className="hidden px-2 py-3 text-right md:table-cell">Win %</th>
                <th scope="col" className="px-4 py-3 text-right">Streak</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr
                  key={row.handle}
                  className={cn("border-t border-line", row.isYou ? "bg-lime/25 dark:bg-lime/10" : "hover:bg-ink/[0.03]")}
                >
                  <td className="px-4 py-3 font-mono font-bold tabular-nums">{row.rank}</td>
                  <th scope="row" className="px-2 py-3 font-semibold">
                    <span className="flex items-center gap-3">
                      <RankEmblem tier={row.tier} size="sm" />
                      <span className="min-w-0">
                        <span className="block max-w-[7rem] truncate sm:max-w-none">{row.isYou ? (remote ? `You (@${row.handle})` : "You (demo player)") : row.handle}</span>
                        <span className="block font-mono text-[11px] font-normal text-muted">{row.tier}</span>
                      </span>
                    </span>
                  </th>
                  <td className="px-2 py-3 text-right font-mono font-bold tabular-nums">{row.rating}</td>
                  <td className="hidden px-2 py-3 text-right font-mono tabular-nums sm:table-cell">
                    {row.wins}–{row.losses}
                  </td>
                  <td className="hidden px-2 py-3 text-right font-mono tabular-nums md:table-cell">
                    {Math.round(winRate(row) * 100)}%
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Streak value={row.streak} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {remote?.more ? <button disabled={remote.loading} onClick={remote.loadMore} className="rounded-full border-2 border-ink px-5 py-2 font-bold">Load more players</button> : null}
    </div>
  );
}
