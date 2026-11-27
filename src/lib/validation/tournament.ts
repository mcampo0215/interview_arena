import { z } from "zod";
import type { Difficulty } from "@/types";
export const tournamentCreateSchema=z.strictObject({id:z.uuid(),name:z.string().trim().min(3).max(80),
 difficulty:z.enum(["Easy","Medium","Hard"]),startsAt:z.iso.datetime({offset:true})});
export const tournamentListSchema=z.strictObject({limit:z.coerce.number().int().min(1).max(30).default(12),
 cursor:z.string().min(1).max(1024).optional(),filter:z.enum(["upcoming","completed","all"]).default("upcoming")});
export type TournamentCreateInput=z.infer<typeof tournamentCreateSchema>;
export type TournamentListInput=z.infer<typeof tournamentListSchema>;
export interface TournamentSummaryDTO {
 id:string;name:string;difficulty:Difficulty;state:string;startsAt:string;sequence:number;serverTime:string;reason:string|null;
 registered:number;waitlisted:number;checkedIn:number;
 registration:{status:string;checkedIn:boolean;seed:number|null;waitPosition:number|null}|null;
}
export interface TournamentDTO extends TournamentSummaryDTO {
 championEntryId:string|null;
 players:{id:string;handle:string;seed:number;isYou:boolean}[];
 matches:{id:string;round:number;position:number;state:string;aEntryId:string|null;bEntryId:string|null;winnerEntryId:string|null;
 readyBy:string|null;youReady:boolean;canReady:boolean;duelId:string|null;reason:string|null;attempts:number}[];
}
export interface TournamentListDTO {items:TournamentSummaryDTO[];nextCursor:string|null}
