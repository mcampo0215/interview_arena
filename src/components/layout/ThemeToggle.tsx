"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/cn";

/** Sliding pill with a sun and a moon; the knob sits under the active theme. Purely visual. */
function SwitchTrack({ dark }: { dark: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-grid h-10 w-[4.5rem] shrink-0 grid-cols-2 items-center rounded-full border-2 border-ink/15 p-0.5 transition-colors group-hover:border-ink"
    >
      <span
        className={cn(
          "absolute left-0.5 top-0.5 size-8 rounded-full bg-ink transition-transform duration-300 ease-out",
          dark && "translate-x-8",
        )}
      />
      <Sun className={cn("relative z-10 mx-auto size-4 transition-colors", dark ? "text-muted" : "text-paper")} />
      <Moon className={cn("relative z-10 mx-auto size-4 transition-colors", dark ? "text-paper" : "text-muted")} />
    </span>
  );
}

/**
 * Light/dark switch. `compact` shows only the sliding track (header); `labeled` adds visible text
 * for menus and the footer. Every instance reads the same theme, so they stay in sync.
 */
export function ThemeToggle({ variant = "compact", className }: { variant?: "compact" | "labeled"; className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";

  if (variant === "labeled") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={dark}
        onClick={toggleTheme}
        className={cn("group flex items-center justify-between gap-4 rounded-2xl px-4 py-2 text-left", className)}
      >
        <span className="grid">
          <span className="text-sm font-bold">Dark mode</span>
          <span aria-hidden="true" className="text-xs text-muted">
            {dark ? "On" : "Off"} · saved on this device
          </span>
        </span>
        <SwitchTrack dark={dark} />
      </button>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className={cn("group rounded-full", className)}
    >
      <SwitchTrack dark={dark} />
    </button>
  );
}
