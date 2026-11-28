import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { CoachDashboard } from "@/features/coach/CoachDashboard";
export const metadata: Metadata = { title: "Coach" };
export default function CoachPage() {
  return <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
    <PageHeader eyebrow="Progress insights" title="Coach" description="Your judged topic results, recent attempts, and transparent practice suggestions."
      aside={<Badge>Evidence-based · no LLM</Badge>} />
    <CoachDashboard />
  </div>;
}
