import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { TournamentBoard } from "@/features/tournaments/TournamentBoard";
export const metadata:Metadata={title:"Tournaments"};
export default function TournamentsPage(){return <div className="mx-auto w-full max-w-7xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
 <PageHeader eyebrow="Brackets" title="Tournaments" description="Scheduled eight-player events with saved registration, check-in, real Python matches and server-owned brackets." aside={<Badge>Unranked tournaments</Badge>} />
 <TournamentBoard />
</div>;}
