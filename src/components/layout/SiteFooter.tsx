import Link from "next/link";
import { NAV_ITEMS } from "@/lib/navigation";
import { ThemeToggle } from "./ThemeToggle";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
        <div className="max-w-md space-y-2">
          <p className="font-display text-xl uppercase">InterviewArena</p>
          <p className="text-sm text-muted">
            Software engineering interview practice, in early development. Accounts, profiles, and the problem catalog are
            real. Practice, ranked duels, private friend rooms, tournaments, rankings, signed-in match history, and topic insights use real local services. Home shows the public catalog and tournament schedule. Demo bots, orbit players, and signed-out demo profiles remain labelled examples.
          </p>
        </div>
        <div className="flex flex-col gap-4 md:items-end">
          <ThemeToggle variant="labeled" className="-mx-4 md:mx-0 md:-mr-4" />
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="text-ink/70 underline-offset-4 hover:text-ink hover:underline">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
