import { ArrowLeft, Code2, Construction } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** Temporary page body for routes that are scheduled for a later build phase. */
export function PlaceholderPage({
  eyebrow,
  title,
  description,
  phase,
  planned,
}: {
  eyebrow: string;
  title: string;
  description: string;
  phase: number;
  planned: readonly string[];
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        aside={<Badge tone="lime">Arrives in Phase {phase}</Badge>}
      />
      <div className="mt-10 grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <Card as="section" className="relative isolate overflow-hidden">
          <h2 className="flex items-center gap-2 font-display text-2xl uppercase">
            <Construction aria-hidden="true" className="size-6" />
            In the build queue
          </h2>
          <p className="mt-2 text-muted">This screen is a navigation placeholder. Planned for this area:</p>
          <ul className="mt-5 grid gap-2">
            {planned.map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-2xl bg-paper px-4 py-3 font-semibold">
                <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-ink" />
                {item}
              </li>
            ))}
          </ul>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 -z-10 size-40 rounded-full border-[18px] border-lime/60 animate-float"
          />
        </Card>
        <Card as="section" tone="dark" className="flex flex-col justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl uppercase">Meanwhile</h2>
            <p className="mt-2 text-paper/70">Warm up in solo practice or head back to the command center.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/practice" variant="accent">
              <Code2 aria-hidden="true" className="size-4" />
              Practice Solo
            </ButtonLink>
            <ButtonLink href="/" variant="inverse">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Command center
            </ButtonLink>
          </div>
        </Card>
      </div>
    </div>
  );
}
