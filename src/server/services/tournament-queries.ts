import "server-only";
import { z } from "zod";
import type { Tournament,TournamentEntry,Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import type { TournamentDTO,TournamentSummaryDTO,TournamentListInput,TournamentListDTO } from "@/lib/validation/tournament";
import { dbNow } from "./duels";
type Row=Tournament&{entries:TournamentEntry[]};
function visibleEntries(viewer?:string):Prisma.TournamentEntryWhereInput{
 return {OR:[{status:{in:["registered","waitlist"]}},{seed:{not:null}},...(viewer?[{userId:viewer}]:[])]};
}
function summary(t:Row,now:Date,viewer?:string):TournamentSummaryDTO{
 const own=viewer?t.entries.find(e=>e.userId===viewer):undefined;
 const waiting=t.entries.filter(e=>e.status==="waitlist"&&e.userId).sort((a,b)=>a.joinedAt.getTime()-b.joinedAt.getTime()||a.id.localeCompare(b.id));
 return {id:t.id,name:t.name,difficulty:t.difficulty,state:t.state,startsAt:t.startsAt.toISOString(),sequence:t.sequence,serverTime:now.toISOString(),reason:t.reason,
  registered:t.entries.filter(e=>e.userId&&(e.status==="registered"||e.seed!==null)).length,
  waitlisted:waiting.length,checkedIn:t.entries.filter(e=>e.userId&&e.checkedInAt&&["registered","waitlist","seeded","eliminated","winner"].includes(e.status)).length,
  registration:own?{status:own.status,checkedIn:!!own.checkedInAt,seed:own.seed,waitPosition:own.status==="waitlist"?waiting.findIndex(e=>e.id===own.id)+1:null}:null};
}
export async function listTournaments(viewer:string|undefined,input:TournamentListInput):Promise<TournamentListDTO>{
 let cursor:{key:string;at:string;id:string}|null=null;
 if(input.cursor)try{cursor=z.strictObject({key:z.string(),at:z.iso.datetime(),id:z.uuid()}).parse(JSON.parse(Buffer.from(input.cursor,"base64url").toString("utf8")));}catch{throw new ApiError(422,"validation_failed","Invalid tournament cursor.");}
 if(cursor&&cursor.key!==input.filter)throw new ApiError(422,"validation_failed","Cursor does not match this filter.");
 const asc=input.filter==="upcoming";
 return prisma.$transaction(async tx=>{
  const now=await dbNow(tx);
  const rows=await tx.tournament.findMany({where:{
   ...(input.filter==="upcoming"?{state:{in:["registration","live","paused"]}}:input.filter==="completed"?{state:{in:["completed","cancelled"]}}:{}),
   ...(cursor?{OR:[{startsAt:asc?{gt:new Date(cursor.at)}:{lt:new Date(cursor.at)}},
    {startsAt:new Date(cursor.at),id:asc?{gt:cursor.id}:{lt:cursor.id}}]}:{})},
   orderBy:[{startsAt:asc?"asc":"desc"},{id:asc?"asc":"desc"}],take:input.limit+1,include:{entries:{where:visibleEntries(viewer)}}});
  const page=rows.slice(0,input.limit),last=page.at(-1);
  return {items:page.map(t=>summary(t,now,viewer)),nextCursor:rows.length>input.limit&&last?
   Buffer.from(JSON.stringify({key:input.filter,at:last.startsAt.toISOString(),id:last.id})).toString("base64url"):null};
 },{isolationLevel:"RepeatableRead"});
}
export async function getTournament(viewer:string|undefined,id:string):Promise<TournamentDTO>{
 return prisma.$transaction(async tx=>{
  const now=await dbNow(tx);
  const t=await tx.tournament.findUnique({where:{id},include:{entries:{where:visibleEntries(viewer)}}});
  if(!t)throw new ApiError(404,"not_found","Tournament not found.");
  const players=await tx.tournamentEntry.findMany({where:{tournamentId:id,seed:{not:null}},orderBy:{seed:"asc"},select:{id:true,userId:true,seed:true,user:{select:{handle:true}}}});
  const own=viewer?t.entries.find(e=>e.userId===viewer):undefined;
  const matches=await tx.tournamentMatch.findMany({where:{tournamentId:id},orderBy:[{round:"asc"},{position:"asc"}],
   include:{attempts:{orderBy:{number:"desc"},take:1,select:{duelId:true,duel:{select:{state:true}}}}}});
  return {...summary(t,now,viewer),championEntryId:t.championEntryId,
   players:players.map(e=>({id:e.id,handle:e.user?.handle??"Deleted player",seed:e.seed!,isYou:!!viewer&&e.userId===viewer})),
   matches:matches.map(m=>{
    const isA=!!own&&m.aEntryId===own.id,isB=!!own&&m.bEntryId===own.id,member=isA||isB;
    const resultPending=m.state==="active"&&["completed","cancelled"].includes(m.attempts[0]?.duel?.state??"");
    return {id:m.id,round:m.round,position:m.position,state:resultPending?"result_pending":m.state,
     aEntryId:m.aEntryId,bEntryId:m.bEntryId,winnerEntryId:m.winnerEntryId,readyBy:m.readyBy?.toISOString()??null,
     youReady:isA?!!m.aReadyAt:isB?!!m.bReadyAt:false,
     canReady:member&&t.state==="live"&&m.state==="ready"&&!!m.readyBy&&now<m.readyBy,
     duelId:member&&["active","completed","paused"].includes(m.state)?m.attempts[0]?.duelId??null:null,
     reason:m.reason,attempts:m.attemptCount};
   })};
 },{isolationLevel:"RepeatableRead"});
}
