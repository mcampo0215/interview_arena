"use client";

import { RotateCcw } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Card";

export default function RouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col items-start justify-center gap-6 px-4 py-24 sm:px-6 lg:px-8">
      <Eyebrow>Unexpected error</Eyebrow>
      <h1 className="font-display text-5xl uppercase leading-[0.9] sm:text-7xl">
        Runtime <span className="bg-lime px-2 text-on-lime">exception.</span>
      </h1>
      <p className="max-w-lg text-lg text-muted">Something on this screen failed to render. Try again, or head back to the command center.</p>
      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={reset}>
          <RotateCcw aria-hidden="true" className="size-5" />
          Try again
        </Button>
        <ButtonLink href="/" size="lg" variant="secondary">
          Command center
        </ButtonLink>
      </div>
    </div>
  );
}
