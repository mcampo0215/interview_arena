import "server-only";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { tournamentCreateSchema,type TournamentCreateInput } from "@/lib/validation/tournament";
import { dbNow } from "./duels";
import { tournamentTransaction,resumeTournamentTx } from "./tournament-engine";
import { auditTournament,bumpTournament,cancelTournamentTx,TOURNAMENT_OPEN } from "./tournament-state";
function validateTime(startsAt:string,now:Date){
 const at=new Date(startsAt);
 if(at.getTime()<now.getTime()+30_000||at.getTime()>now.getTime()+90*86400_000)
  throw new ApiError(422,"validation_failed","Schedule must be at least 30 seconds and at most 90 days ahead, with an explicit timezone.");
 return at;
}
/** Local maintenance only. No browser route grants organizer privileges. */
export async function createScheduledTournament(raw:TournamentCreateInput){
 const input=tournamentCreateSchema.parse(raw);
 return prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421,5)`;
  const previous=await tx.tournament.findUnique({where:{id:input.id}});
  if(previous){
   if(previous.name!==input.name||previous.difficulty!==input.difficulty||previous.startsAt.getTime()!==Date.parse(input.startsAt))
    throw new ApiError(409,"conflict","Tournament ID already used with other settings.");
   return {id:previous.id};
  }
  const now=await dbNow(tx),startsAt=validateTime(input.startsAt,now);
  if(await tx.tournament.count({where:{state:{in:TOURNAMENT_OPEN}}})>=20)throw new ApiError(409,"conflict","There are already 20 open tournaments.");
  await tx.tournament.create({data:{...input,startsAt,createdAt:now}});
  await auditTournament(tx,input.id,"created",now);
  return {id:input.id};
 });
}
export async function rescheduleTournament(id:string,startsAt:string){
 await tournamentTransaction(id,async(tx,t,now)=>{
  if(t.state!=="registration")throw new ApiError(409,"conflict","Only an unstarted event can be rescheduled.");
  if(await tx.tournamentEntry.count({where:{tournamentId:id,status:{in:["registered","waitlist"]},checkedInAt:{not:null},userId:{not:null}}}))
   throw new ApiError(409,"conflict","Checked-in events cannot be rescheduled. Cancel explicitly instead.");
  const at=validateTime(startsAt,now);
  await tx.tournament.update({where:{id},data:{startsAt:at}});
  await auditTournament(tx,id,"rescheduled",now,at.toISOString());await bumpTournament(tx,id);
 });
}
export async function cancelTournament(id:string,note:string){
 if(!note.trim()||note.length>160)throw new ApiError(422,"validation_failed","A cancellation reason of 1–160 characters is required.");
 await tournamentTransaction(id,async(tx,t,now)=>{
  if(t.state==="completed")throw new ApiError(409,"conflict","A completed tournament cannot be cancelled.");
  if(t.state==="cancelled")return;
  await cancelTournamentTx(tx,t,now,"organizer_cancelled");
  await auditTournament(tx,id,"organizer_note",now,note.trim());
 });
}
export async function retryTournament(id:string){await tournamentTransaction(id,resumeTournamentTx);}
