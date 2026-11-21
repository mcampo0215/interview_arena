"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2)).toUpperCase();
}

function useSignOut(onDone?: () => void) {
  const router = useRouter();
  return async () => {
    await authClient.signOut();
    onDone?.();
    router.refresh();
  };
}

/** Header account control: sign-in link when signed out, avatar menu when signed in. */
export function AccountMenu({ className }: { className?: string }) {
  const session = authClient.useSession();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const signOut = useSignOut(() => setOpen(false));

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  if (session.isPending) {
    return <span aria-hidden="true" className={cn("size-10 animate-pulse rounded-full bg-ink/10", className)} />;
  }

  const user = session.data?.user;
  if (!user) {
    return (
      <Link href="/sign-in" className={buttonClasses({ variant: "ghost", className })}>
        Sign in
      </Link>
    );
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Account menu for @${user.handle}`}
        onClick={() => setOpen((value) => !value)}
        className="theme-light grid size-10 place-items-center rounded-full bg-ink font-display text-sm text-lime ring-offset-2 ring-offset-paper hover:ring-2 hover:ring-ink dark:ring-1 dark:ring-white/15"
      >
        {initials(user.name)}
      </button>
      <div
        id={menuId}
        hidden={!open}
        className="absolute right-0 top-12 z-50 w-60 space-y-1 rounded-2xl border-2 border-ink bg-paper p-2 shadow-[4px_4px_0_0_var(--color-ink)]"
      >
        <div className="px-3 py-2">
          <p className="truncate text-sm font-bold">{user.name}</p>
          <p className="truncate font-mono text-xs text-muted">@{user.handle}</p>
        </div>
        <Link
          href="/profile"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold hover:bg-ink/5"
        >
          <UserRound aria-hidden="true" className="size-4" />
          Profile
        </Link>
        <button
          type="button"
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold hover:bg-ink/5"
        >
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </button>
      </div>
    </div>
  );
}

/** Account rows for the mobile navigation panel. */
export function MobileAccountLinks({ onNavigate }: { onNavigate: () => void }) {
  const session = authClient.useSession();
  const signOut = useSignOut(onNavigate);
  const user = session.data?.user;
  const rowClass = "flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-bold hover:bg-ink/5";

  if (session.isPending) return null;
  if (!user) {
    return (
      <div className="grid gap-1">
        <Link href="/sign-in" onClick={onNavigate} className={rowClass}>
          Sign in
        </Link>
        <Link href="/sign-up" onClick={onNavigate} className={rowClass}>
          Create account
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-1">
      <p className="px-4 pt-1 font-mono text-xs text-muted">Signed in as @{user.handle}</p>
      <button type="button" onClick={() => void signOut()} className={rowClass}>
        Sign out
        <LogOut aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
