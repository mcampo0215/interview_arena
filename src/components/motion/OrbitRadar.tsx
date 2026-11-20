import { ORBIT_PLAYERS } from "@/data/home";
import { cn } from "@/lib/cn";
import type { OrbitPlayer } from "@/types";

const RING_RADIUS: Record<OrbitPlayer["ring"], number> = { inner: 24, outer: 41 };

// Fixed positions keep server and client markup identical (no Math.random during render).
const PARTICLES = [
  { x: 12, y: 18, size: 6, delay: 0 },
  { x: 84, y: 12, size: 4, delay: -2 },
  { x: 92, y: 58, size: 5, delay: -4 },
  { x: 70, y: 88, size: 4, delay: -1 },
  { x: 22, y: 82, size: 6, delay: -6 },
  { x: 6, y: 50, size: 3, delay: -3 },
  { x: 40, y: 6, size: 3, delay: -5 },
  { x: 58, y: 30, size: 3, delay: -7 },
  { x: 30, y: 62, size: 4, delay: -8 },
  { x: 76, y: 44, size: 3, delay: -2.5 },
] as const;

function position(player: OrbitPlayer) {
  const radians = (player.angle * Math.PI) / 180;
  const radius = RING_RADIUS[player.ring];
  return {
    left: `${(50 + radius * Math.sin(radians)).toFixed(3)}%`,
    top: `${(50 - radius * Math.cos(radians)).toFixed(3)}%`,
  };
}

function Ring({ ring, spin, counterSpin }: { ring: OrbitPlayer["ring"]; spin: string; counterSpin: string }) {
  return (
    <div className={cn("absolute inset-0", spin)}>
      {ORBIT_PLAYERS.filter((player) => player.ring === ring).map((player) => (
        <div
          key={player.handle}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={position(player)}
        >
          <div className={counterSpin}>
            <span
              className={cn(
                "grid size-10 place-items-center rounded-full border-2 border-ink font-mono text-xs font-bold sm:size-12 sm:text-sm",
                ring === "inner" ? "bg-lime text-on-lime" : "bg-paper text-ink",
              )}
            >
              {player.initials}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrbitRadar({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Animated radar showing simulated demo players orbiting the arena"
      className={cn("relative aspect-square w-full select-none", className)}
    >
      {PARTICLES.map((particle, index) => (
        <span
          key={index}
          aria-hidden="true"
          className="absolute rounded-full bg-ink/25 animate-drift"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: particle.size,
            height: particle.size,
            animationDelay: `${particle.delay}s`,
          }}
        />
      ))}

      <div className="absolute inset-[4%] rounded-full border border-ink/15" />
      <div className="absolute inset-[9%] rounded-full border-2 border-dashed border-ink/20 animate-orbit-slow-ccw" />
      <div className="absolute inset-[26%] rounded-full border border-ink/20" />
      <div className="absolute inset-[38%] rounded-full border border-ink/25" />
      <div className="absolute inset-x-[4%] top-1/2 h-px bg-ink/10" />
      <div className="absolute inset-y-[4%] left-1/2 w-px bg-ink/10" />

      <div
        className="absolute inset-[4%] rounded-full animate-sweep"
        style={{
          background:
            "conic-gradient(from 0deg, rgb(216 255 66 / 0.75), rgb(216 255 66 / 0.15) 22%, transparent 30%)",
        }}
      />

      {/* Each ring's badges counter-rotate so initials stay upright. */}
      <Ring ring="outer" spin="animate-orbit-slow-ccw" counterSpin="animate-orbit-slow" />
      <Ring ring="inner" spin="animate-orbit" counterSpin="animate-orbit-ccw" />

      <div className="absolute inset-[39%] grid place-items-center">
        <span
          className="absolute inset-0 rounded-full bg-ink/20 animate-live"
          style={{ animationDuration: "2.4s" }}
        />
        <span className="theme-light relative grid size-full place-items-center rounded-full bg-ink font-display text-2xl text-lime shadow-[0_0_0_6px_var(--color-paper)] sm:text-4xl dark:shadow-[0_0_0_6px_#0f100e]">
          1v1
        </span>
      </div>
    </div>
  );
}
