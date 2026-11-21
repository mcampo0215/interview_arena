"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { NAV_ITEMS, isActivePath } from "@/lib/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "./ThemeToggle";
import { AccountMenu, MobileAccountLinks } from "@/features/auth/AccountMenu";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex min-w-0 items-center gap-2" onClick={() => setOpen(false)}>
          <span
            aria-hidden="true"
            className="theme-light grid size-8 shrink-0 place-items-center rounded-lg bg-ink font-display text-sm text-lime transition-transform duration-300 group-hover:-rotate-6 dark:ring-1 dark:ring-white/15"
          >
            IA
          </span>
          <span className="truncate font-display text-base uppercase tracking-tight sm:text-lg">
            Interview<span className="text-muted">Arena</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative rounded-full px-3.5 py-2 text-sm font-bold transition-colors",
                      active ? "bg-ink text-paper" : "text-ink/70 hover:bg-ink/5 hover:text-ink",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="hidden sm:inline-flex" />
          <AccountMenu className="hidden sm:block" />
          <span className="hidden sm:block">
            <Link href="/duel" className={buttonClasses({ variant: "accent" })}>
              Start a Duel
            </Link>
          </span>
          <button
            ref={toggleRef}
            type="button"
            className="grid size-10 place-items-center rounded-full border-2 border-ink lg:hidden"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          </button>
        </div>
      </div>

      <nav
        id={panelId}
        aria-label="Primary mobile"
        hidden={!open}
        className="border-t border-line bg-paper lg:hidden"
      >
        <ul className="mx-auto grid max-w-7xl gap-1 px-4 py-4 sm:px-6">
          {NAV_ITEMS.map((item, index) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-baseline justify-between rounded-2xl px-4 py-3 font-display text-2xl uppercase",
                    active ? "bg-ink text-paper" : "hover:bg-ink/5",
                  )}
                >
                  {item.label}
                  <span className={cn("font-mono text-xs", active ? "text-paper/70" : "text-muted")}>
                    0{index + 1}
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="mt-2 border-t border-line pt-2">
            <ThemeToggle variant="labeled" className="w-full hover:bg-ink/5" />
          </li>
          <li className="sm:hidden">
            <MobileAccountLinks onNavigate={() => setOpen(false)} />
          </li>
          <li className="pt-2 sm:hidden">
            <Link
              href="/duel"
              onClick={() => setOpen(false)}
              className={buttonClasses({ variant: "accent", size: "lg", className: "w-full" })}
            >
              Start a Duel
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
