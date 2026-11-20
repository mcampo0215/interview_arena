import { RankEmblem } from "@/components/ui/RankEmblem";
import { cn } from "@/lib/cn";
import type { DuelPlayer } from "@/types";

export function PlayerCard({
  player,
  caption,
  align = "left",
  className,
}: {
  player: DuelPlayer;
  caption: string;
  align?: "left" | "right";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-3xl border-2 border-ink bg-paper p-4 shadow-[5px_5px_0_0_var(--color-ink)] sm:p-5",
        align === "right" && "flex-row-reverse text-right",
        className,
      )}
    >
      <RankEmblem tier={player.tier} size="lg" />
      <div className="min-w-0">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-muted">{caption}</p>
        <p className="truncate font-display text-2xl uppercase leading-tight">{player.displayName}</p>
        <p className="font-mono text-xs text-muted">
          {player.tier} · {player.rating} rating
        </p>
      </div>
    </div>
  );
}
