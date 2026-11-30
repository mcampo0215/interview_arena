import { cn } from "@/lib/cn";
import { familyFor } from "@/lib/rank";
import type { RankFamily, RankTier } from "@/types";
const TIER_STYLE: Record<RankFamily, string> = {
  Bronze: "bg-[#c08457] text-[#2a1708]",
  Silver: "bg-[#b9bec4] text-[#1c1f22]",
  Gold: "bg-[#e8b93c] text-[#2b2005]",
  Platinum: "bg-[#b5e2de] text-[#12332e]",
  Sapphire: "bg-[#9ac5ff] text-[#102c50]",
  Obsidian: "bg-[#b8a2d4] text-[#28163e]",
  Zenith: "bg-lime text-on-lime",
};
/** Original diamond emblem; the adjacent full tier label remains the accessible identity. */
export function RankEmblem({ tier, size = "md" }: { tier: RankTier; size?: "sm" | "md" | "lg" }) {
  return <span aria-hidden="true" className={cn("grid shrink-0 rotate-45 place-items-center rounded-md ring-2 ring-ink/80",
    TIER_STYLE[familyFor(tier)], size === "sm" && "size-6", size === "md" && "size-9", size === "lg" && "size-14 rounded-xl")}>
    <span className={cn("-rotate-45 font-display", size === "lg" ? "text-xl" : size === "md" ? "text-sm" : "text-[10px]")}>
      {tier[0]}{tier.at(-1)}
    </span>
  </span>;
}
