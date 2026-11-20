"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";

/** Progress bar that fills when scrolled into view. Motion's reduced-motion config skips the animation. */
export function AnimatedBar({
  value,
  label,
  className,
  barClassName = "bg-ink",
}: {
  value: number;
  label: string;
  className?: string;
  barClassName?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2.5 overflow-hidden rounded-full bg-ink/10", className)}
    >
      <motion.div
        className={cn("h-full rounded-full", barClassName)}
        initial={{ width: 0 }}
        whileInView={{ width: `${value}%` }}
        viewport={{ once: true, amount: 0.6 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
