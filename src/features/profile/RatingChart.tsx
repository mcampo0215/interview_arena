"use client";

import { motion } from "motion/react";
import { TIER_FLOORS } from "@/lib/rank";

const W = 600;
const H = 220;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

export function RatingChart({ history: supplied, demo = true }: { history: readonly number[]; demo?: boolean }) {
  const history = supplied.length ? supplied : [0];
  const min = Math.max(0, Math.floor((Math.min(...history) - 40) / 50) * 50);
  const max = Math.ceil((Math.max(...history) + 40) / 50) * 50;
  const x = (index: number) => PAD.left + (index / Math.max(1, history.length - 1)) * (W - PAD.left - PAD.right);
  const y = (rating: number) => PAD.top + (1 - (rating - min) / (max - min)) * (H - PAD.top - PAD.bottom);
  const path = history.map((rating, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(rating).toFixed(1)}`).join(" ");
  const thresholds = TIER_FLOORS.filter((floor) => floor.min > min && floor.min < max);
  const peak = Math.max(...history);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${demo ? "Demo " : ""}Rating over the last ${history.length} matches: from ${history[0]} to ${history[history.length - 1]}, peak ${peak}.`}
      className="h-auto w-full"
    >
      {thresholds.map((floor) => (
        <g key={floor.tier}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(floor.min)} y2={y(floor.min)} className="stroke-ink/25" strokeDasharray="4 6" />
          <text x={W - PAD.right} y={y(floor.min) - 6} textAnchor="end" className="fill-muted font-mono text-[11px]">
            {floor.tier} {floor.min}
          </text>
        </g>
      ))}
      <text x={PAD.left - 8} y={y(max) + 4} textAnchor="end" className="fill-muted font-mono text-[11px]">
        {max}
      </text>
      <text x={PAD.left - 8} y={y(min) + 4} textAnchor="end" className="fill-muted font-mono text-[11px]">
        {min}
      </text>
      <text x={PAD.left} y={H - 6} className="fill-muted font-mono text-[11px]">
        Match 1
      </text>
      <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-muted font-mono text-[11px]">
        Latest
      </text>
      <motion.path
        d={path}
        fill="none"
        className="stroke-ink"
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.4, ease: "easeInOut" }}
      />
      {history.map((rating, index) => (
        <circle
          key={index}
          cx={x(index)}
          cy={y(rating)}
          r={index === history.length - 1 ? 6 : 3.5}
          className={index === history.length - 1 ? "fill-lime stroke-ink" : "fill-paper stroke-ink"}
          strokeWidth={2}
        />
      ))}
    </svg>
  );
}
