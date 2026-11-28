import { Zap } from "lucide-react";
import type { TickerEvent } from "@/types";

function TickerList({ events, hidden }: { events: readonly TickerEvent[]; hidden?: boolean }) {
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {events.map((event) => (
        <li key={event.id} className="flex items-center gap-3 whitespace-nowrap px-6 text-sm">
          <Zap aria-hidden="true" className="size-4 fill-lime text-lime" />
          <span className="font-mono font-bold text-lime">{event.handle ? "@" + event.handle : event.label}</span>
          <span className="text-paper/80">{event.action}</span>
          <span className="font-semibold text-paper">{event.detail}</span>
        </li>
      ))}
    </ul>
  );
}

/** Continuously scrolling feed. The duplicate copy makes the loop seamless and is hidden from assistive tech. */
export function Ticker({ events, label }: { events: readonly TickerEvent[]; label: string }) {
  return (
    <div className="relative overflow-hidden" role="region" aria-label={label} data-pause-on-hover>
      <div className="flex w-max animate-ticker">
        <TickerList events={events} />
        <TickerList events={events} hidden />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-12 bg-linear-to-r from-ink" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-linear-to-l from-ink" />
    </div>
  );
}
