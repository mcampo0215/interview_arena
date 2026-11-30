"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { useMe } from "@/hooks/useMe";
import { RealProfile } from "./RealProfile";
import { ProfileView } from "./ProfileView";

type DemoProps = Omit<ComponentProps<typeof ProfileView>, "account">;

/** Shows the signed-in user's saved profile, or the demo card with a sign-in prompt. */
export function ProfileScreen(props: DemoProps) {
  const { status, me, error, save } = useMe();

  if (status === "loading") {
    return (
      <div aria-busy="true" aria-label="Loading profile" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="h-72 animate-pulse rounded-3xl bg-ink/5" />
        <div className="h-72 animate-pulse rounded-3xl bg-ink/5" />
      </div>
    );
  }

  if (status === "ready" && me) {
    return <RealProfile key={me.id} demoProps={props} account={{ me, save }} />;
  }

  return (
    <div className="space-y-6">
      <div
        role={status === "error" ? "alert" : undefined}
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-dashed border-ink/25 p-5"
      >
        <p className="text-sm">
          {status === "error"
            ? `Could not load your profile (${error}). The sample profile below is not your account.`
            : "This is a demo profile. Sign in to see your rating, matches, and achievements."}
        </p>
        {status === "error" ? null : (
          <div className="flex flex-wrap gap-2">
            <Link href="/sign-in?next=/profile" className={buttonClasses({ variant: "secondary" })}>
              Sign in
            </Link>
            <Link href="/sign-up?next=/profile" className={buttonClasses({ variant: "accent" })}>
              Create account
            </Link>
          </div>
        )}
      </div>
      <ProfileView key="demo" {...props} />
    </div>
  );
}
