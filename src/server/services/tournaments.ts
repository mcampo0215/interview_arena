import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { dbNow } from "./duels";
import { advanceTournament,tournamentTransaction } from "./tournament-engine";
import { bumpTournament,rebalanceRegistration } from "./tournament-state";
import { getTournament } from "./tournament-queries";
async function quota(userId:string){
 const allowed=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(739421,6)`;
  const now=await dbNow(tx),action="tournament",old=await tx.duelLimit.findUnique({where:{userId_action:{userId,action}}});
  const fresh=!old||now.getTime()-old.windowAt.getTime()>=60_000,count=fresh?1:old.count+1;
  await tx.duelLimit.upsert({where:{userId_action:{userId,action}},create:{userId,action,count,windowAt:now},
   update:{count,...(fresh?{windowAt:now}:{})}});
  return count<=30;
 });
 if(!allowed)throw new ApiError(429,"rate_limited","Tournament action limit reached. Try again shortly.");
}
export async function registerTournament(userId:string,id:string){
 await quota(userId);
 await tournamentTransaction(id,async(tx,t,now)=>{
  if(t.state!=="registration"||now>=t.startsAt)throw new ApiError(409,"conflict","Registration has closed.");
  await rebalanceRegistration(tx,id);
  const own=await tx.tournamentEntry.findUnique({where:{tournamentId_userId:{tournamentId:id,userId}}});
  if(own&&["registered","waitlist"].includes(own.status))return;
  const active=await tx.tournamentEntry.findMany({where:{tournamentId:id,status:{in:["registered","waitlist"]},userId:{not:null}},select:{status:true,place:true}});
  if(active.length>=24)throw new ApiError(409,"conflict","This event and its waitlist are full.");
  const used=new Set(active.filter(e=>e.status==="registered").map(e=>e.place));
  const place=Array.from({length:8},(_,i)=>i+1).find(n=>!used.has(n))??null;
  await tx.tournamentEntry.upsert({where:{tournamentId_userId:{tournamentId:id,userId}},
   create:{id:randomUUID(),tournamentId:id,userId,status:place?"registered":"waitlist",place,joinedAt:now},
   update:{status:place?"registered":"waitlist",place,checkedInAt:null,joinedAt:now}});
  await bumpTournament(tx,id);
 });
 return getTournament(userId,id);
}
export async function withdrawTournament(userId:string,id:string){
 await quota(userId);
 await tournamentTransaction(id,async(tx,t,now)=>{
  if(t.state!=="registration"||now>=t.startsAt)throw new ApiError(409,"conflict","Registration is locked. Use match forfeit after the event starts.");
  const own=await tx.tournamentEntry.findUnique({where:{tournamentId_userId:{tournamentId:id,userId}}});
  if(!own||own.status==="withdrawn")return;
  await tx.tournamentEntry.update({where:{id:own.id},data:{status:"withdrawn",place:null,checkedInAt:null}});
  await tx.tournamentSeat.deleteMany({where:{tournamentId:id,userId}});
  await rebalanceRegistration(tx,id);await bumpTournament(tx,id);
 });
 return getTournament(userId,id);
}
export async function checkInTournament(userId:string,id:string){
 await quota(userId);
 await tournamentTransaction(id,async(tx,t,now)=>{
  if(t.state!=="registration"||now>=t.startsAt||now.getTime()<t.startsAt.getTime()-600_000)
   throw new ApiError(409,"conflict","Check-in opens ten minutes before start and closes at start.");
  const own=await tx.tournamentEntry.findUnique({where:{tournamentId_userId:{tournamentId:id,userId}}});
  if(!own||!["registered","waitlist"].includes(own.status))throw new ApiError(404,"not_found","Registration not found.");
  const reserved=await tx.tournamentSeat.findUnique({where:{userId}});
  if(reserved&&reserved.tournamentId!==id)throw new ApiError(409,"conflict","You are checked into another tournament.");
  if(await tx.activeDuelSeat.findUnique({where:{userId}})||await tx.rankedQueue.findFirst({where:{userId,state:"waiting",heartbeatAt:{gt:new Date(now.getTime()-20_000)},session:{expiresAt:{gt:now}}}}))
   throw new ApiError(409,"conflict","Finish your current duel or leave the ranked queue before checking in.");
  if(own.checkedInAt&&reserved)return;
  await tx.tournamentEntry.update({where:{id:own.id},data:{checkedInAt:now}});
  await tx.tournamentSeat.upsert({where:{userId},create:{userId,tournamentId:id},update:{}});
  await bumpTournament(tx,id);
 });
 return getTournament(userId,id);
}
export async function readyTournamentMatch(userId:string,id:string,matchId:string){
 await quota(userId);
 await tournamentTransaction(id,async(tx,t,now)=>{
  const own=await tx.tournamentEntry.findUnique({where:{tournamentId_userId:{tournamentId:id,userId}}});
  let match=await tx.tournamentMatch.findFirst({where:{id:matchId,tournamentId:id}});
  if(!own||!match||![match.aEntryId,match.bEntryId].includes(own.id))throw new ApiError(404,"not_found","Tournament match not found.");
  await advanceTournament(tx,t,now);
  const current=await tx.tournament.findUniqueOrThrow({where:{id}});
  match=await tx.tournamentMatch.findUniqueOrThrow({where:{id:matchId}});
  if(match.state==="active"||match.state==="completed")return;
  if(current.state!=="live"||match.state!=="ready")return;
  await tx.tournamentMatch.update({where:{id:match.id},data:own.id===match.aEntryId?{aReadyAt:match.aReadyAt??now}:{bReadyAt:match.bReadyAt??now}});
  await bumpTournament(tx,id);await advanceTournament(tx,current,now);
 });
 return getTournament(userId,id);
}
