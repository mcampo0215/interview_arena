import type { Metadata } from "next";
import { DuelArena } from "@/features/duel/DuelArena";

export const metadata: Metadata = { title: "Duels" };

export default function DuelPage() {
  return <DuelArena />;
}
