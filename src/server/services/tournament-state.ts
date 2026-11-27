import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma,Tournament,TournamentMatch } from "@/generated/prisma/client";
import { ApiError } from "@/server/api/errors";
import { lockDuel,voidTournamentDuel } from "./duels";
export type TournamentTx=Prisma.TransactionClient;
export const TOURNAMENT_OPEN=["registration","live","paused"];
export async function lockTournament(tx:TournamentTx,id:string):Promise<Tournament>{
 const rows=await tx.$queryRaw<Tournament[]>`SELECT * FROM tournament WHERE id=${id} FOR UPDATE`;
 if(!rows[0])throw new ApiError(404,"not_found","Tournament not found.");
 return rows[0];
}
export async function bumpTournament(tx:TournamentTx,id:string){
 return tx.tournament.update({where:{id},data:{sequence:{increment:1}}});
}
export async function auditTournament(tx:TournamentTx,id:string,action:string,now:Date,note?:string){
 await tx.tournamentAudit.create({data:{tournamentId:id,action,createdAt:now,note}});
}
export async function pauseTournament(tx:TournamentTx,t:Tournament,now:Date,reason:string){
 t=await tx.tournament.findUniqueOrThrow({where:{id:t.id}});
 if(t.state==="completed"||t.state==="cancelled")return t;
 if(t.state!=="paused"){
  await tx.tournament.update({where:{id:t.id},data:{state:"paused",pausedAt:now,reason}});
  await auditTournament(tx,t.id,"paused",now,reason);
  return bumpTournament(tx,t.id);
 }
 return t;
}
export async function cancelTournamentTx(tx:TournamentTx,t:Tournament,now:Date,reason:string){
 if(t.state==="completed"||t.state==="cancelled")return;
 const attempts=await tx.tournamentAttempt.findMany({where:{match:{tournamentId:t.id}},select:{duelId:true}});
 for(const attempt of attempts)if(attempt.duelId){
  const duel=await lockDuel(tx,attempt.duelId);
  if(["waiting","countdown","active","judging_pending"].includes(duel.state))await voidTournamentDuel(tx,duel,now);
 }
 await tx.tournament.update({where:{id:t.id},data:{state:"cancelled",reason,finishedAt:now}});
 await tx.tournamentSeat.deleteMany({where:{tournamentId:t.id}});
 await auditTournament(tx,t.id,"cancelled",now,reason);
 await bumpTournament(tx,t.id);
}
export async function rebalanceRegistration(tx:TournamentTx,id:string){
 await tx.tournamentEntry.updateMany({where:{tournamentId:id,userId:null,status:"registered"},data:{status:"no_show",place:null}});
 const registered=await tx.tournamentEntry.findMany({where:{tournamentId:id,status:"registered",userId:{not:null}},select:{place:true}});
 const used=new Set(registered.map(e=>e.place));
 const waiting=await tx.tournamentEntry.findMany({where:{tournamentId:id,status:"waitlist",userId:{not:null}},
  orderBy:[{joinedAt:"asc"},{id:"asc"}],take:8-registered.length,select:{id:true}});
 for(const entry of waiting){
  const place=Array.from({length:8},(_,i)=>i+1).find(n=>!used.has(n))!;
  used.add(place);await tx.tournamentEntry.update({where:{id:entry.id},data:{place,status:"registered"}});
 }
}
export async function seedTournament(tx:TournamentTx,t:Tournament,now:Date){
 const entries=await tx.tournamentEntry.findMany({where:{tournamentId:t.id,status:{in:["registered","waitlist"]},userId:{not:null}},
  orderBy:[{joinedAt:"asc"},{id:"asc"}],select:{id:true,userId:true,place:true,checkedInAt:true,joinedAt:true,status:true,
   user:{select:{profile:{select:{rating:true}}}}}});
 const eligible=entries.filter(e=>e.checkedInAt);
 const roster=[...eligible.filter(e=>e.status==="registered"),...eligible.filter(e=>e.status==="waitlist")].slice(0,8);
 if(roster.length!==8){await cancelTournamentTx(tx,t,now,"insufficient_check_in");return false;}
 const selected=new Set(roster.map(e=>e.id));
 await tx.tournamentEntry.updateMany({where:{tournamentId:t.id,status:{in:["registered","waitlist"]},id:{notIn:[...selected]}},
  data:{status:"not_selected",place:null}});
 const used=new Set(roster.filter(e=>e.place!==null).map(e=>e.place));
 roster.sort((a,b)=>(b.user?.profile?.rating??1200)-(a.user?.profile?.rating??1200)||a.joinedAt.getTime()-b.joinedAt.getTime()||a.id.localeCompare(b.id));
 for(let i=0;i<roster.length;i++){
  const e=roster[i],place=e.place??Array.from({length:8},(_,j)=>j+1).find(n=>!used.has(n))!;used.add(place);
  await tx.tournamentEntry.update({where:{id:e.id},data:{status:"seeded",seed:i+1,place}});
 }
 await tx.tournamentSeat.deleteMany({where:{tournamentId:t.id,userId:{notIn:roster.map(e=>e.userId!)}}});
 const pairs=[[0,7],[3,4],[2,5],[1,6]];
 for(let round=0;round<3;round++)for(let position=0;position<(4>>round);position++){
  await tx.tournamentMatch.create({data:{id:randomUUID(),tournamentId:t.id,round,position,
   ...(round===0?{state:"ready",aEntryId:roster[pairs[position][0]].id,bEntryId:roster[pairs[position][1]].id,readyBy:new Date(now.getTime()+60_000)}:{})}});
 }
 await tx.tournament.update({where:{id:t.id},data:{state:"live",startedAt:now,lastTickAt:now}});
 await auditTournament(tx,t.id,"seeded",now);await bumpTournament(tx,t.id);return true;
}
export async function completeTournamentMatch(tx:TournamentTx,t:Tournament,m:TournamentMatch,winner:string,now:Date,reason:string){
 if(m.state==="completed")return;
 if(winner!==m.aEntryId&&winner!==m.bEntryId)throw new Error("Invalid tournament winner");
 await tx.tournamentMatch.update({where:{id:m.id},data:{state:"completed",winnerEntryId:winner,reason}});
 const loser=winner===m.aEntryId?m.bEntryId:m.aEntryId;
 if(loser){
  const entry=await tx.tournamentEntry.update({where:{id:loser},data:{status:"eliminated"}});
  if(entry.userId)await tx.tournamentSeat.deleteMany({where:{tournamentId:t.id,userId:entry.userId}});
 }
 if(m.round===2){
  await tx.tournament.update({where:{id:t.id},data:{state:"completed",championEntryId:winner,finishedAt:now,reason:null}});
  await tx.tournamentEntry.update({where:{id:winner},data:{status:"winner"}});
  await tx.tournamentSeat.deleteMany({where:{tournamentId:t.id}});
  await auditTournament(tx,t.id,"completed",now);
 }else{
  const next=await tx.tournamentMatch.findUniqueOrThrow({where:{tournamentId_round_position:{tournamentId:t.id,round:m.round+1,position:Math.floor(m.position/2)}}});
  const field=m.position%2===0?"aEntryId":"bEntryId";
  if(next[field]&&next[field]!==winner)throw new Error("Conflicting tournament advancement");
  await tx.tournamentMatch.update({where:{id:next.id},data:{[field]:winner}});
 }
 await bumpTournament(tx,t.id);
}
