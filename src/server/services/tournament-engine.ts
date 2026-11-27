import "server-only";
import { randomUUID } from "node:crypto";
import type { Tournament,TournamentMatch } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { advanceDuel,createPinnedDuel,dbNow,lockDuel,requireServices,OPEN_STATES } from "./duels";
import { TOURNAMENT_OPEN,auditTournament,bumpTournament,cancelTournamentTx,completeTournamentMatch,lockTournament,pauseTournament,seedTournament,type TournamentTx } from "./tournament-state";
export async function activateTournamentSlots(tx:TournamentTx,id:string,now:Date){
 const ready=await tx.tournamentMatch.updateMany({where:{tournamentId:id,state:"waiting_players",aEntryId:{not:null},bEntryId:{not:null}},
  data:{state:"ready",readyBy:new Date(now.getTime()+60_000)}});
 if(ready.count)await bumpTournament(tx,id);
}
async function pauseSlot(tx:TournamentTx,t:Tournament,m:TournamentMatch,now:Date,reason:string){
 await tx.tournamentMatch.update({where:{id:m.id},data:{state:"paused",reason}});
 await pauseTournament(tx,t,now,reason);await bumpTournament(tx,t.id);
}
async function launch(tx:TournamentTx,t:Tournament,m:TournamentMatch,now:Date){
 const entries=await tx.tournamentEntry.findMany({where:{id:{in:[m.aEntryId!,m.bEntryId!]}},select:{id:true,userId:true}});
 const a=entries.find(e=>e.id===m.aEntryId)?.userId,b=entries.find(e=>e.id===m.bEntryId)?.userId;
 if(!a||!b){await pauseSlot(tx,t,m,now,"participant_unavailable");return;}
 if(await tx.tournamentSeat.count({where:{tournamentId:t.id,userId:{in:[a,b]}}})!==2){await pauseSlot(tx,t,m,now,"participant_unavailable");return;}
 if(m.attemptCount>=3){await pauseSlot(tx,t,m,now,"attempt_limit");return;}
 if(await tx.activeDuelSeat.count({where:{userId:{in:[a,b]}}})||await tx.duel.count({where:{state:{in:OPEN_STATES}}})>=100){
  await pauseSlot(tx,t,m,now,"participant_or_capacity_unavailable");return;
 }
 const gate=await requireServices(tx,now),number=m.attemptCount+1;
 const {id}=await createPinnedDuel(tx,a,{difficulty:t.difficulty,idempotencyKey:"tournament:"+m.id+":"+number},now,gate,b,"tournament");
 await tx.tournamentAttempt.create({data:{id:randomUUID(),matchId:m.id,number,duelId:id,createdAt:now}});
 await tx.tournamentMatch.update({where:{id:m.id},data:{state:"active",attemptCount:number,reason:null}});
 await bumpTournament(tx,t.id);
}
/** Admission -> tournament -> duel lock order. No judge privileges or untrusted execution here. */
export async function advanceTournament(tx:TournamentTx,initial:Tournament,now:Date){
 let t=initial;
 if(!TOURNAMENT_OPEN.includes(t.state))return;
 if(t.state==="registration"){
  if(now<t.startsAt)return;
  const ready=await tx.tournamentEntry.count({where:{tournamentId:t.id,status:{in:["registered","waitlist"]},checkedInAt:{not:null},userId:{not:null}}});
  if(ready<8){await cancelTournamentTx(tx,t,now,"insufficient_check_in");return;}
  try{await requireServices(tx,now);}catch(e){
   if(!(e instanceof ApiError)||e.status!==503)throw e;
   if(now.getTime()-t.startsAt.getTime()>=60_000)await cancelTournamentTx(tx,t,now,"service_unavailable_at_start");
   return;
  }
  await seedTournament(tx,t,now);t=await tx.tournament.findUniqueOrThrow({where:{id:t.id}});
 }
 if(t.state==="paused"&&t.pausedAt&&now.getTime()-t.pausedAt.getTime()>=1800_000){
  await cancelTournamentTx(tx,t,now,"pause_expired");return;
 }
 if(t.state==="live"&&t.lastTickAt&&now.getTime()-t.lastTickAt.getTime()>15_000)t=await pauseTournament(tx,t,now,"service_interrupted");
 if(t.state==="live"){
  try{await requireServices(tx,now);}catch(e){
   if(!(e instanceof ApiError)||e.status!==503)throw e;
   t=await pauseTournament(tx,t,now,"judge_unavailable");
  }
 }
 // Existing match clocks continue during a bracket pause; collect only real terminal outcomes.
 const active=await tx.tournamentMatch.findMany({where:{tournamentId:t.id,state:"active"},include:{attempts:{orderBy:{number:"desc"},take:1}}});
 for(const m of active){
  const id=m.attempts[0]?.duelId;
  if(!id){await pauseSlot(tx,t,m,now,"missing_match");continue;}
  const duel=await advanceDuel(tx,await lockDuel(tx,id),now);
  if(OPEN_STATES.includes(duel.state))continue;
  if(duel.state==="completed"&&duel.winnerId){
   const entry=await tx.tournamentEntry.findFirst({where:{tournamentId:t.id,userId:duel.winnerId,id:{in:[m.aEntryId!,m.bEntryId!]}}});
   if(!entry)throw new Error("Tournament result membership mismatch");
   await completeTournamentMatch(tx,t,m,entry.id,now,duel.reason??"accepted");
  }else await pauseSlot(tx,t,m,now,duel.state==="cancelled"?"judge_or_match_unavailable":"draw");
  t=await tx.tournament.findUniqueOrThrow({where:{id:t.id}});
 }
 t=await tx.tournament.findUniqueOrThrow({where:{id:t.id}});
 if(t.state==="live"){
  await activateTournamentSlots(tx,t.id,now);
  const ready=await tx.tournamentMatch.findMany({where:{tournamentId:t.id,state:"ready"},orderBy:[{round:"asc"},{position:"asc"}]});
  for(const m of ready){
   if((await tx.tournament.findUniqueOrThrow({where:{id:t.id}})).state!=="live")break;
   if(m.aReadyAt&&m.bReadyAt){await launch(tx,t,m,now);continue;}
   if(m.readyBy&&now>=m.readyBy){
    if(m.aReadyAt||m.bReadyAt)await completeTournamentMatch(tx,t,m,m.aReadyAt?m.aEntryId!:m.bEntryId!,now,"no_show");
    else await pauseSlot(tx,t,m,now,"both_no_show");
   }
  }
  if((await tx.tournament.findUniqueOrThrow({where:{id:t.id}})).state==="live")await activateTournamentSlots(tx,t.id,now);
 }
 await tx.tournament.update({where:{id:t.id},data:{lastTickAt:now}});
}
export async function tournamentTransaction<T>(id:string,fn:(tx:TournamentTx,t:Tournament,now:Date)=>Promise<T>){
 return prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421,5)`;
  return fn(tx,await lockTournament(tx,id),await dbNow(tx));
 },{timeout:15_000});
}
export async function sweepTournaments(){
 const rows=await prisma.tournament.findMany({where:{state:{in:TOURNAMENT_OPEN}},take:20,orderBy:{startsAt:"asc"},select:{id:true}});
 for(const {id} of rows)await tournamentTransaction(id,advanceTournament);
}
export async function resumeTournamentTx(tx:TournamentTx,t:Tournament,now:Date){
 if(t.state!=="paused")throw new ApiError(409,"conflict","Only a paused tournament can be retried.");
 await requireServices(tx,now);
 if(await tx.tournamentMatch.count({where:{tournamentId:t.id,state:"paused",attemptCount:{gte:3}}}))throw new ApiError(409,"conflict","Match retry limit reached; cancel this tournament.");
 await tx.tournamentMatch.updateMany({where:{tournamentId:t.id,state:{in:["paused","ready"]}},
  data:{state:"ready",readyBy:new Date(now.getTime()+60_000),aReadyAt:null,bReadyAt:null,reason:null}});
 await tx.tournament.update({where:{id:t.id},data:{state:"live",pausedAt:null,reason:null,lastTickAt:now}});
 await activateTournamentSlots(tx,t.id,now);await auditTournament(tx,t.id,"retried",now);await bumpTournament(tx,t.id);
}
