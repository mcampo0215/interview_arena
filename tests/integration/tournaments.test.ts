import { beforeEach,describe,expect,it } from "vitest";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { prisma } from "@/server/db/client";
import { createScheduledTournament,cancelTournament,retryTournament,rescheduleTournament } from "@/server/services/admin-tournaments";
import { registerTournament,withdrawTournament,checkInTournament,readyTournamentMatch } from "@/server/services/tournaments";
import { getTournament,listTournaments } from "@/server/services/tournament-queries";
import { sweepTournaments } from "@/server/services/tournament-engine";
import { createRoom,forfeitDuel,getDuel } from "@/server/services/duels";
import { enqueueRanked } from "@/server/services/ranked-queue";
import { POST as registerPost } from "@/app/api/v1/tournaments/[id]/registration/route";
import { POST as readyPost } from "@/app/api/v1/tournaments/[id]/matches/[matchId]/ready/route";
import { Client,ORIGIN,resetUsers } from "../helpers/client";
// Controlled clocks/forfeits below test DB invariants. Actual scheduled Python brackets run in browser QA.
let clients:Client[],ids:string[];
async function event(){
 const [clock]=await prisma.$queryRaw<{at:Date}[]>`SELECT clock_timestamp() AS at`;
 const input={id:randomUUID(),name:"Tournament test",difficulty:"Easy" as const,startsAt:new Date(clock.at.getTime()+120_000).toISOString()};
 await createScheduledTournament(input);return input;
}
async function populate(id:string,count=8){for(let i=0;i<count;i++)await registerTournament(ids[i],id);}
async function start(id:string){
 for(let i=0;i<8;i++)await checkInTournament(ids[i],id);
 await prisma.$executeRaw`UPDATE tournament SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${id}`;
 await sweepTournaments();expect((await getTournament(ids[0],id)).state).toBe("live");
}
async function launch(id:string,round=0,position=0){
 const slot=await prisma.tournamentMatch.findUniqueOrThrow({where:{tournamentId_round_position:{tournamentId:id,round,position}}});
 const a=(await prisma.tournamentEntry.findUniqueOrThrow({where:{id:slot.aEntryId!}})).userId!;
 const b=(await prisma.tournamentEntry.findUniqueOrThrow({where:{id:slot.bEntryId!}})).userId!;
 await readyTournamentMatch(a,id,slot.id);await readyTournamentMatch(b,id,slot.id);
 const attempt=await prisma.tournamentAttempt.findFirstOrThrow({where:{matchId:slot.id},orderBy:{number:"desc"}});
 return {slot,a,b,duelId:attempt.duelId!};
}
beforeEach(async()=>{
 await resetUsers();clients=[];ids=[];
 const [clock]=await prisma.$queryRaw<{at:Date}[]>`SELECT clock_timestamp() AS at`;
 const gate={enabled:true,runtimeVersion:"test-runtime",policyVersion:"test-policy",heartbeatAt:clock.at};
 await prisma.judgeControl.upsert({where:{id:"local"},create:{id:"local",...gate},update:gate});
 await prisma.realtimeControl.upsert({where:{id:"local"},create:{id:"local",heartbeatAt:clock.at},update:{heartbeatAt:clock.at}});
 for(let i=0;i<10;i++){const client=new Client();expect((await client.signUp("p6_"+i)).status).toBe(200);clients.push(client);
  ids.push((await prisma.user.findUniqueOrThrow({where:{handle:"p6_"+i}})).id);}
});
describe("tournament registration and authorization",()=>{
 it("requires sessions/origin/strict bodies, keeps organizer controls out of browser APIs",async()=>{
  const t=await event();
  const post=(client:Client,body={},origin=ORIGIN)=>registerPost(client.request("/api/v1/tournaments/"+t.id+"/registration",
   {method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body)}),{params:Promise.resolve({id:t.id})});
  expect((await post(new Client())).status).toBe(401);expect((await post(clients[0],{},"https://evil.test")).status).toBe(403);
  expect((await post(clients[0],{winnerId:ids[0]})).status).toBe(422);expect((await post(clients[0])).status).toBe(200);
  const command=spawnSync(process.execPath,["scripts/tournament-admin.mjs","create"],{windowsHide:true,stdio:"pipe",timeout:5000});
  expect(command.status).toBe(1);expect(await prisma.tournament.count()).toBe(1);
 });
 it("caps concurrent registrations at eight and promotes the oldest waitlisted player once",async()=>{
  const t=await event();await Promise.all(ids.map(user=>registerTournament(user,t.id)));
  expect(await prisma.tournamentEntry.count({where:{tournamentId:t.id,status:"registered"}})).toBe(8);
  expect(await prisma.tournamentEntry.count({where:{tournamentId:t.id,status:"waitlist"}})).toBe(2);
  const queued=await prisma.tournamentEntry.findFirstOrThrow({where:{tournamentId:t.id,status:"waitlist"},orderBy:[{joinedAt:"asc"},{id:"asc"}]});
  const seated=await prisma.tournamentEntry.findFirstOrThrow({where:{tournamentId:t.id,status:"registered"}});
  await Promise.all([withdrawTournament(seated.userId!,t.id),withdrawTournament(seated.userId!,t.id)]);
  expect((await prisma.tournamentEntry.findUniqueOrThrow({where:{id:queued.id}})).status).toBe("registered");
  await Promise.all([registerTournament(queued.userId!,t.id),registerTournament(queued.userId!,t.id)]);
  expect(await prisma.tournamentEntry.count({where:{tournamentId:t.id,status:"registered"}})).toBe(8);
  expect(await prisma.tournamentEntry.count()).toBe(10);
 });
 it("respects check-in windows and exclusive duel/queue/tournament reservations",async()=>{
  const t=await event(),other=await event();await populate(t.id);await registerTournament(ids[0],other.id);
  const room=await createRoom(ids[0],{difficulty:"Easy",idempotencyKey:randomUUID()});
  await expect(checkInTournament(ids[0],t.id)).rejects.toMatchObject({status:409});
  await forfeitDuel(ids[0],room.id);
  const session=(await prisma.session.findFirstOrThrow({where:{userId:ids[0]}})).id;
  const ticket=await enqueueRanked(ids[0],session,"Easy",randomUUID());
  await expect(checkInTournament(ids[0],t.id)).rejects.toMatchObject({status:409});
  await prisma.rankedQueue.update({where:{id:ticket.id},data:{state:"cancelled"}});
  await checkInTournament(ids[0],t.id);await checkInTournament(ids[0],t.id);
  await expect(checkInTournament(ids[0],other.id)).rejects.toMatchObject({status:409});
  await expect(createRoom(ids[0],{difficulty:"Easy",idempotencyKey:randomUUID()})).rejects.toMatchObject({status:409});
  await expect(enqueueRanked(ids[0],session,"Easy",randomUUID())).rejects.toMatchObject({status:409});
  await withdrawTournament(ids[0],t.id);expect(await prisma.tournamentSeat.count()).toBe(0);
 });
 it("caps the full waitlist under concurrent joins",async()=>{
  const t=await event(),everyone=[...ids];
  for(let i=10;i<25;i++){const client=new Client();await client.signUp("p6_extra"+i);everyone.push((await prisma.user.findUniqueOrThrow({where:{handle:"p6_extra"+i}})).id);}
  const results=await Promise.allSettled(everyone.map(user=>registerTournament(user,t.id)));
  expect(results.filter(r=>r.status==="fulfilled")).toHaveLength(24);
  expect(await prisma.tournamentEntry.count({where:{status:"registered"}})).toBe(8);
  expect(await prisma.tournamentEntry.count({where:{status:"waitlist"}})).toBe(16);
 });
 it("rejects early and late check-in",async()=>{
  const t=await event();await populate(t.id);
  await prisma.tournament.update({where:{id:t.id},data:{startsAt:new Date(Date.now()+1800_000)}});
  await expect(checkInTournament(ids[0],t.id)).rejects.toMatchObject({status:409});
  await prisma.$executeRaw`UPDATE tournament SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${t.id}`;
  await expect(checkInTournament(ids[0],t.id)).rejects.toMatchObject({status:409});
 });
 it("replaces a deleted account without leaking its former identity",async()=>{
  const t=await event();await populate(t.id,9);for(let i=0;i<9;i++)await checkInTournament(ids[i],t.id);
  await prisma.user.delete({where:{id:ids[0]}});
  await prisma.$executeRaw`UPDATE tournament SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${t.id}`;
  await sweepTournaments();const dto=await getTournament(ids[1],t.id);
  expect(dto.state).toBe("live");expect(dto.players).toHaveLength(8);
  expect(dto.players.some(p=>p.handle==="p6_0")).toBe(false);expect(dto.players.some(p=>p.handle==="p6_8")).toBe(true);
 });
 it("seeds checked-in replacements using the exact eight-player bracket order",async()=>{
  const t=await event();await populate(t.id,10);
  for(const i of [0,1,2,3,4,5,6,8])await checkInTournament(ids[i],t.id);
  await prisma.$executeRaw`UPDATE tournament SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${t.id}`;
  await Promise.all([sweepTournaments(),sweepTournaments()]);
  const dto=await getTournament(ids[0],t.id);
  expect(dto.players).toHaveLength(8);expect(dto.players.some(p=>p.handle==="p6_8")).toBe(true);
  const seed=new Map(dto.players.map(p=>[p.id,p.seed]));
  expect(dto.matches.filter(m=>m.round===0).map(m=>[seed.get(m.aEntryId!),seed.get(m.bEntryId!)])).toEqual([[1,8],[4,5],[3,6],[2,7]]);
  expect(dto.matches).toHaveLength(7);expect(await prisma.tournamentSeat.count()).toBe(8);
  await expect(registerTournament(ids[9],t.id)).rejects.toMatchObject({status:409});
 });
 it("cancels an undersubscribed start without inventing players or winners",async()=>{
  const t=await event();await populate(t.id);for(let i=0;i<7;i++)await checkInTournament(ids[i],t.id);
  await prisma.$executeRaw`UPDATE tournament SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${t.id}`;
  await sweepTournaments();const dto=await getTournament(ids[0],t.id);
  expect(dto.state).toBe("cancelled");expect(dto.reason).toBe("insufficient_check_in");expect(dto.championEntryId).toBeNull();
  expect(dto.matches).toHaveLength(0);expect(await prisma.tournamentSeat.count()).toBe(0);
 });
 it("bounds mutation spam and rejects cursor tampering",async()=>{
  const t=await event();for(let i=0;i<30;i++)await registerTournament(ids[0],t.id);
  await expect(registerTournament(ids[0],t.id)).rejects.toMatchObject({status:429});
  await expect(listTournaments(undefined,{filter:"all",limit:1,cursor:"invalid"})).rejects.toMatchObject({status:422});
  await event();const page=await listTournaments(undefined,{filter:"all",limit:1});
  expect(page.items).toHaveLength(1);expect(page.nextCursor).not.toBeNull();
  expect((await listTournaments(undefined,{filter:"all",limit:1,cursor:page.nextCursor!})).items[0].id).not.toBe(page.items[0].id);
 });
});
describe("real match association and safe progression",()=>{
 it("authorizes ready actions and never discloses another player's duel link or private data",async()=>{
  const t=await event();await populate(t.id);await start(t.id);const m=await launch(t.id);
  const outsider=await getTournament(ids[8],t.id),publicView=await getTournament(undefined,t.id);
  expect(outsider.matches.every(x=>x.duelId===null)).toBe(true);expect(publicView.registration).toBeNull();
  expect(JSON.stringify(outsider)).not.toMatch(/email|source|sessionId|suiteHash|runtimeVersion|userId/);
  const response=await readyPost(clients[8].request("/api/v1/tournaments/x",{method:"POST",headers:{origin:ORIGIN,"content-type":"application/json"},body:"{}"}),
   {params:Promise.resolve({id:t.id,matchId:m.slot.id})});expect(response.status).toBe(404);
  await Promise.all([readyTournamentMatch(m.a,t.id,m.slot.id),readyTournamentMatch(m.b,t.id,m.slot.id)]);
  expect(await prisma.tournamentAttempt.count({where:{matchId:m.slot.id}})).toBe(1);
  expect((await getDuel(m.a,m.duelId)).kind).toBe("tournament");
 });
 it("advances all seven recorded duels once and leaves Elo unchanged",async()=>{
  const t=await event();await populate(t.id);await start(t.id);
  for(let round=0;round<3;round++)for(let p=0;p<(4>>round);p++){
   const m=await launch(t.id,round,p);await forfeitDuel(m.b,m.duelId);await Promise.all([sweepTournaments(),sweepTournaments()]);
  }
  const result=await getTournament(ids[0],t.id);expect(result.state).toBe("completed");
  expect(result.players.find(p=>p.id===result.championEntryId)?.seed).toBe(1);
  expect(result.matches.filter(m=>m.state==="completed")).toHaveLength(7);
  expect(await prisma.tournamentAttempt.count()).toBe(7);expect(await prisma.ratingEvent.count()).toBe(0);
  expect((await prisma.profile.findMany()).every(p=>p.rating===1200)).toBe(true);expect(await prisma.tournamentSeat.count()).toBe(0);
  const final=result.matches.find(m=>m.round===2)!;
  await expect(prisma.tournamentMatch.update({where:{id:final.id},data:{winnerEntryId:final.bEntryId}})).rejects.toThrow();
  await expect(cancelTournament(t.id,"cannot rewrite winner")).rejects.toMatchObject({status:409});
 });
 it("awards a documented no-show only to the player who actually readied",async()=>{
  const t=await event();await populate(t.id);await start(t.id);
  const slot=await prisma.tournamentMatch.findFirstOrThrow({where:{tournamentId:t.id,round:0,position:0}});
  const a=(await prisma.tournamentEntry.findUniqueOrThrow({where:{id:slot.aEntryId!}})).userId!;
  await readyTournamentMatch(a,t.id,slot.id);
  await prisma.tournamentMatch.update({where:{id:slot.id},data:{readyBy:new Date(0)}});
  await sweepTournaments();const current=await prisma.tournamentMatch.findUniqueOrThrow({where:{id:slot.id}});
  expect(current.winnerEntryId).toBe(slot.aEntryId);expect(current.reason).toBe("no_show");
  expect(await prisma.tournamentAttempt.count()).toBe(0);expect(await prisma.ratingEvent.count()).toBe(0);
 });
 it("pauses when both players miss readiness, retries explicitly, and expires abandoned pauses",async()=>{
  const t=await event();await populate(t.id);await start(t.id);
  const slot=await prisma.tournamentMatch.findFirstOrThrow({where:{tournamentId:t.id,round:0,position:0}});
  await prisma.tournamentMatch.update({where:{id:slot.id},data:{readyBy:new Date(0)}});await sweepTournaments();
  expect((await getTournament(ids[0],t.id)).state).toBe("paused");expect((await getTournament(ids[0],t.id)).championEntryId).toBeNull();
  await retryTournament(t.id);expect((await getTournament(ids[0],t.id)).state).toBe("live");
  await prisma.tournamentMatch.update({where:{id:slot.id},data:{readyBy:new Date(0)}});await sweepTournaments();
  await prisma.tournament.update({where:{id:t.id},data:{pausedAt:new Date(0)}});await sweepTournaments();
  expect((await getTournament(ids[0],t.id)).reason).toBe("pause_expired");expect(await prisma.tournamentSeat.count()).toBe(0);
 });
 it("pauses a real drawn duel and creates a new bounded attempt without advancing the old one",async()=>{
  const t=await event();await populate(t.id);await start(t.id);const one=await launch(t.id);
  await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '2 seconds',"deadlineAt"=clock_timestamp()-interval '1 second' WHERE id=${one.duelId}`;
  await sweepTournaments();expect((await getTournament(ids[0],t.id)).state).toBe("paused");
  expect((await prisma.tournamentMatch.findUniqueOrThrow({where:{id:one.slot.id}})).winnerEntryId).toBeNull();
  await retryTournament(t.id);const two=await launch(t.id);expect(two.duelId).not.toBe(one.duelId);
  await forfeitDuel(two.b,two.duelId);await sweepTournaments();
  expect((await prisma.tournamentMatch.findUniqueOrThrow({where:{id:one.slot.id}})).winnerEntryId).toBe(one.slot.aEntryId);
  expect(await prisma.tournamentAttempt.count({where:{matchId:one.slot.id}})).toBe(2);
 });
 it("bounds replay attempts and never awards an arbitrary winner for draws",async()=>{
  const t=await event();await populate(t.id);await start(t.id);
  for(let attempt=0;attempt<3;attempt++){
   const m=await launch(t.id);
   await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '2 seconds',"deadlineAt"=clock_timestamp()-interval '1 second' WHERE id=${m.duelId}`;
   await sweepTournaments();expect((await getTournament(ids[0],t.id)).state).toBe("paused");
   if(attempt<2)await retryTournament(t.id);
  }
  await expect(retryTournament(t.id)).rejects.toMatchObject({status:409});
  expect((await getTournament(ids[0],t.id)).championEntryId).toBeNull();expect(await prisma.ratingEvent.count()).toBe(0);
 });
 it("persists infrastructure pauses instead of blaming a player or rolling them back",async()=>{
  const t=await event();await populate(t.id);await start(t.id);
  const slot=await prisma.tournamentMatch.findFirstOrThrow({where:{tournamentId:t.id,round:0,position:0}});
  const a=(await prisma.tournamentEntry.findUniqueOrThrow({where:{id:slot.aEntryId!}})).userId!;
  await prisma.tournament.update({where:{id:t.id},data:{lastTickAt:new Date(0)}});
  expect((await readyTournamentMatch(a,t.id,slot.id)).state).toBe("paused");
  expect((await prisma.tournament.findUniqueOrThrow({where:{id:t.id}})).reason).toBe("service_interrupted");
  expect(await prisma.tournamentMatch.count({where:{state:"completed"}})).toBe(0);
 });
 it("audits safe admin cancellation, voids running games and does not publish operator notes",async()=>{
  const t=await event();await populate(t.id);await start(t.id);const m=await launch(t.id);
  await cancelTournament(t.id,"operator diagnostic stays private");await cancelTournament(t.id,"retry same intent");
  const dto=await getTournament(ids[0],t.id);expect(dto.state).toBe("cancelled");
  expect(JSON.stringify(dto)).not.toContain("operator diagnostic");expect((await getDuel(m.a,m.duelId)).state).toBe("cancelled");
  expect(await prisma.tournamentSeat.count()).toBe(0);expect(await prisma.ratingEvent.count()).toBe(0);
  expect(await prisma.tournamentAudit.count({where:{tournamentId:t.id,action:"cancelled"}})).toBe(1);
 });
 it("validates schedules and prevents changing a checked-in event",async()=>{
  const t=await event();await populate(t.id);await checkInTournament(ids[0],t.id);
  await expect(rescheduleTournament(t.id,new Date(Date.now()+3600_000).toISOString())).rejects.toMatchObject({status:409});
  await expect(createScheduledTournament({...t,id:randomUUID(),startsAt:new Date(0).toISOString()})).rejects.toMatchObject({status:422});
 });
});
