import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({
  as: Tag = "div",
  tone = "light",
  className,
  children,
}: {
  as?: "div" | "article" | "section" | "li";
  tone?: "light" | "dark";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "rounded-3xl border p-5 sm:p-6",
        tone === "dark" ? "border-ink bg-ink text-paper" : "border-line bg-white/70",
        "transition-[transform,box-shadow,border-color] duration-300",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Eyebrow({
  inverse,
  className,
  children,
}: {
  inverse?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "font-mono text-xs font-semibold uppercase tracking-[0.2em]",
        inverse ? "text-paper/60" : "text-muted",
        className,
      )}
    >
      {children}
    </p>
  );
}
