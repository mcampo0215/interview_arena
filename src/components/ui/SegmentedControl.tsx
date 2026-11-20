"use client";

import { cn } from "@/lib/cn";

/** Single-choice filter rendered as pressed/unpressed buttons. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex flex-wrap gap-1 rounded-full border-2 border-ink/15 p-1", className)}>
      {options.map((option) => {
        const pressed = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-8 rounded-full px-3.5 text-sm font-bold transition-colors",
              pressed ? "bg-ink text-paper" : "text-ink/70 hover:bg-ink/5 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
