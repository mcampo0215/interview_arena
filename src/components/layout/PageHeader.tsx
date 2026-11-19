import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/Card";

export function PageHeader({
  eyebrow,
  title,
  description,
  aside,
}: {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <header className="grid gap-6 border-b border-line pb-10 md:grid-cols-[1fr_auto] md:items-end">
      <div className="space-y-4">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="font-display text-[clamp(2.25rem,9.5vw,4.5rem)] leading-[0.9] uppercase tracking-tight text-balance [overflow-wrap:anywhere]">
          {title}
        </h1>
        <p className="max-w-2xl text-lg text-muted">{description}</p>
      </div>
      {aside ? <div className="md:pb-2">{aside}</div> : null}
    </header>
  );
}
