import { cn } from "@/lib/cn";
import type { RankTier } from "@/types";

const TIER_STYLE: Record<RankTier, string> = {
  Bronze: "bg-[#c08457] text-[#2a1708]",
  Silver: "bg-[#b9bec4] text-[#1c1f22]",
  Gold: "bg-[#e8b93c] text-[#2b2005]",
  Platinum: "bg-lime text-on-lime",
};

/** Diamond badge showing a rank tier's initial. Pair with visible text for the tier name. */
export function RankEmblem({ tier, size = "md" }: { tier: RankTier; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 rotate-45 place-items-center rounded-md ring-2 ring-ink/80",
        TIER_STYLE[tier],
        size === "sm" && "size-6",
        size === "md" && "size-9",
        size === "lg" && "size-14 rounded-xl",
      )}
    >
      <span className={cn("-rotate-45 font-display", size === "lg" ? "text-xl" : size === "md" ? "text-sm" : "text-[10px]")}>
        {tier[0]}
      </span>
    </span>
  );
}
