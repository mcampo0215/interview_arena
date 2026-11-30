import { beforeEach,describe,expect,it } from "vitest";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { enqueueRanked,matchRankedQueue,cancelQueue,heartbeatQueue } from "@/server/services/ranked-queue";
import { createRoom,joinRoom,getDuel,forfeitDuel } from "@/server/services/duels";
import { createSubmission } from "@/server/services/submissions";
import { eloDelta } from "@/server/services/ratings";
import { listRankings,listMatches,ratingHistory,achievements } from "@/server/services/competition";
import { POST as queuePost,GET as queueGet } from "@/app/api/v1/duels/queue/route";
import { GET as historyGet } from "@/app/api/v1/me/matches/route";
import { GET as rankingsGet } from "@/app/api/v1/rankings/route";
import { Client,ORIGIN,resetUsers } from "../helpers/client";
// Controlled verdicts/times below exercise DB concurrency. Real browser/judge verification is separate.
let ada:Client,bob:Client,a:string,b:string,sa:string,sb:string;
const input={q:"",tier:"all" as const,sort:"rating" as const,limit:20};
async function queue(userId:string,sessionId:string,difficulty:"Easy"|"Hard"="Easy",id=randomUUID()){
  return enqueueRanked(userId,sessionId,difficulty,id);
}
async function match(){
  const first=await queue(a,sa),second=await queue(b,sb);
  await matchRankedQueue();
  const row=await prisma.rankedQueue.findUniqueOrThrow({where:{id:first.id}});
  expect(row.state).toBe("matched");
  expect((await prisma.rankedQueue.findUniqueOrThrow({where:{id:second.id}})).duelId).toBe(row.duelId);
  return row.duelId!;
}
beforeEach(async()=>{
  await resetUsers();ada=new Client();bob=new Client();await ada.signUp("ada");await bob.signUp("bob");
  a=(await prisma.user.findUniqueOrThrow({where:{handle:"ada"}})).id;b=(await prisma.user.findUniqueOrThrow({where:{handle:"bob"}})).id;
  // Controlled legacy-rating fixtures preserve coverage for existing accounts above the floor.
  await prisma.profile.updateMany({where:{userId:{in:[a,b]}},data:{rating:1200}});
  sa=(await prisma.session.findFirstOrThrow({where:{userId:a}})).id;sb=(await prisma.session.findFirstOrThrow({where:{userId:b}})).id;
  const [clock]=await prisma.$queryRaw<{at:Date}[]>`SELECT clock_timestamp() AS at`;
  await prisma.realtimeControl.upsert({where:{id:"local"},create:{id:"local",heartbeatAt:clock.at},update:{heartbeatAt:clock.at}});
  const gate={enabled:true,runtimeVersion:"test-runtime",policyVersion:"test-policy",heartbeatAt:clock.at};
  await prisma.judgeControl.upsert({where:{id:"local"},create:{id:"local",...gate},update:gate});
});
describe("ranked queue",()=>{
  it("requires session and origin, rejects server-owned fields",async()=>{
    const post=(client:Client,extra={},origin=ORIGIN)=>queuePost(client.request("/api/v1/duels/queue",{method:"POST",headers:{origin,"content-type":"application/json"},
      body:JSON.stringify({difficulty:"Easy",idempotencyKey:randomUUID(),...extra})}));
    expect((await post(new Client())).status).toBe(401);expect((await post(ada,{},"https://evil.test")).status).toBe(403);
    expect((await post(ada,{rating:1900})).status).toBe(422);
    expect((await queueGet(ada.request("/api/v1/duels/queue"))).status).toBe(200);
    expect(await prisma.rankedQueue.count()).toBe(0);
  });
  it("deduplicates queue requests and prevents self-match or a second waiting entry",async()=>{
    const id=randomUUID();await Promise.all([queue(a,sa,"Easy",id),queue(a,sa,"Easy",id)]);
    expect(await prisma.rankedQueue.count()).toBe(1);
    await expect(queue(a,sa)).rejects.toMatchObject({status:409});
    await matchRankedQueue();expect(await prisma.duel.count()).toBe(0);
    await expect(queue(a,sa,"Hard",id)).rejects.toMatchObject({status:409});
    await expect(queue(a,sb)).rejects.toMatchObject({status:401});
  });
  it("separates ranked match keys from reused private-room keys",async()=>{
    const id=randomUUID();
    const room=await createRoom(a,{difficulty:"Easy",idempotencyKey:id});await forfeitDuel(a,room.id);
    await queue(a,sa,"Easy",id);await queue(b,sb);await matchRankedQueue();
    const entry=await prisma.rankedQueue.findUniqueOrThrow({where:{id}});
    expect(entry.state).toBe("matched");expect(entry.duelId).not.toBe(room.id);
    expect((await getDuel(a,entry.duelId!)).kind).toBe("ranked");
  });
  it("isolates difficulties, expires stale presence, and honours session revocation",async()=>{
    const first=await queue(a,sa);await queue(b,sb,"Hard");await matchRankedQueue();expect(await prisma.duel.count()).toBe(0);
    await prisma.rankedQueue.update({where:{id:first.id},data:{heartbeatAt:new Date(0)}});
    expect((await heartbeatQueue(a,sa,first.id)).state).toBe("expired");
    await prisma.session.delete({where:{id:sb}});
    expect(await prisma.rankedQueue.count({where:{userId:b}})).toBe(0);
  });
  it("makes cancellation ticket-bound and cannot cancel a match already created",async()=>{
    const old=await queue(a,sa);await cancelQueue(a,old.id);
    const fresh=await queue(a,sa);await cancelQueue(a,old.id);
    expect((await prisma.rankedQueue.findUniqueOrThrow({where:{id:fresh.id}})).state).toBe("waiting");
    await queue(b,sb);await Promise.all([matchRankedQueue(),matchRankedQueue()]);
    const matched=await cancelQueue(a,fresh.id);expect(matched.state).toBe("matched");
    expect(await prisma.duel.count()).toBe(1);expect(await prisma.duelParticipant.count()).toBe(2);
    await expect(cancelQueue(b,fresh.id)).rejects.toMatchObject({status:404});
  });
  it("bounds queue refresh requests per account",async()=>{
    const entry=await queue(a,sa);
    for(let i=0;i<30;i++)await heartbeatQueue(a,sa,entry.id);
    await expect(heartbeatQueue(a,sa,entry.id)).rejects.toMatchObject({status:429});
  });
  it("keeps private-room admission exclusive with ranked queues",async()=>{
    await queue(a,sa);
    await expect(createRoom(a,{difficulty:"Easy",idempotencyKey:randomUUID()})).rejects.toMatchObject({status:409});
    const room=await createRoom(b,{difficulty:"Easy",idempotencyKey:randomUUID()});
    await expect(joinRoom(a,(await getDuel(b,room.id)).inviteCode!)).rejects.toMatchObject({status:409});
  });
  it("matches within the rating window and widens it as the oldest player waits",async()=>{
    await prisma.profile.update({where:{userId:b},data:{rating:1550}});
    const first=await queue(a,sa);await queue(b,sb);await matchRankedQueue();expect(await prisma.duel.count()).toBe(0);
    await prisma.$executeRaw`UPDATE ranked_queue SET "createdAt"=clock_timestamp()-interval '60 seconds' WHERE id=${first.id}`;
    await matchRankedQueue();expect(await prisma.duel.count()).toBe(1);
  });
});
describe("rating ledger and truthful projections",()=>{
  it("uses K=32 with wins awarded at the zero floor",()=>{
    expect(eloDelta(1200,1200)).toBe(16);expect(eloDelta(1600,1200)).toBe(3);expect(eloDelta(1200,1600)).toBe(29);
    expect(eloDelta(0,0)).toBe(16);
  });
  it("awards a new zero-rated winner once while the loser remains at zero",async()=>{
    await prisma.profile.updateMany({where:{userId:{in:[a,b]}},data:{rating:0}});
    const id=await match();
    await Promise.all([forfeitDuel(b,id),forfeitDuel(b,id),getDuel(a,id)]);
    const winner=await getDuel(a,id),loser=await getDuel(b,id);
    expect(winner.ratingDelta).toBe(16);expect(winner.ratingAfter).toBe(16);
    expect(loser.ratingDelta).toBe(0);expect(loser.ratingAfter).toBe(0);
    expect(await prisma.ratingEvent.count({where:{duelId:id}})).toBe(2);
    expect((await achievements(a)).items.find(x=>x.id==="gold")?.unlocked).toBe(false);
  });
  it("clamps a partial loss at zero without reducing the winner's award",async()=>{
    await prisma.profile.update({where:{userId:a},data:{rating:0}});
    await prisma.profile.update({where:{userId:b},data:{rating:5}});
    const id=await match();await forfeitDuel(b,id);
    expect((await getDuel(a,id)).ratingDelta).toBe(16);
    expect((await getDuel(b,id)).ratingDelta).toBe(-5);
    expect((await prisma.profile.findUniqueOrThrow({where:{userId:b}})).rating).toBe(0);
  });
  it("keeps existing account ratings when another account is created at zero",async()=>{
    const newcomer=new Client();await newcomer.signUp("newcomer");
    expect((await (await newcomer.getMe()).json()).rating).toBe(0);
    expect((await prisma.profile.findUniqueOrThrow({where:{userId:a}})).rating).toBe(1200);
  });
  it("uses the same division boundaries for public filtering and returned tier",async()=>{
    const id=await match();await forfeitDuel(b,id);
    await prisma.profile.update({where:{userId:a},data:{rating:600}});
    await prisma.profile.update({where:{userId:b},data:{rating:599}});
    const gold=await listRankings({...input,tier:"Gold 1"});
    expect(gold.items.map(row=>[row.handle,row.tier])).toEqual([["ada","Gold 1"]]);
    const silver=await listRankings({...input,tier:"Silver 3"});
    expect(silver.items.map(row=>[row.handle,row.tier])).toEqual([["bob","Silver 3"]]);
    await prisma.profile.update({where:{userId:a},data:{rating:5000}});
    expect((await listRankings({...input,tier:"Zenith 3"})).items[0].tier).toBe("Zenith 3");
  });
  it("records a ranked forfeit once, including countdown dodges",async()=>{
    const id=await match();
    await Promise.all([forfeitDuel(b,id),forfeitDuel(b,id),getDuel(a,id)]);
    expect((await getDuel(a,id)).winnerId).toBe(a);
    expect((await getDuel(a,id)).ratingDelta).toBe(16);
    expect((await prisma.profile.findUniqueOrThrow({where:{userId:a}})).rating).toBe(1216);
    expect((await prisma.profile.findUniqueOrThrow({where:{userId:b}})).rating).toBe(1184);
    expect(await prisma.ratingEvent.count()).toBe(2);
    expect((await prisma.rankedStats.findUniqueOrThrow({where:{userId:a}})).wins).toBe(1);
    await expect(prisma.ratingEvent.updateMany({data:{delta:99}})).rejects.toThrow();
    await expect(prisma.ratingEvent.deleteMany()).rejects.toThrow();
    expect(await prisma.ratingEvent.count()).toBe(2);
  });
  it("does not rate private matches or voided infrastructure failures",async()=>{
    const room=await createRoom(a,{difficulty:"Easy",idempotencyKey:randomUUID()});await joinRoom(b,(await getDuel(a,room.id)).inviteCode!);
    await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${room.id}`;
    await forfeitDuel(b,room.id);expect(await prisma.ratingEvent.count()).toBe(0);
    const id=await match();await prisma.realtimeControl.update({where:{id:"local"},data:{heartbeatAt:new Date(0)}});
    expect((await getDuel(a,id)).state).toBe("cancelled");
    expect(await prisma.ratingEvent.count()).toBe(0);
  });
  it("rolls the terminal result back if rating settlement cannot complete",async()=>{
    const id=await match();await prisma.profile.delete({where:{userId:b}});
    await expect(forfeitDuel(b,id)).rejects.toThrow("Missing ranked profile");
    expect((await prisma.duel.findUniqueOrThrow({where:{id}})).state).toBe("countdown");
    expect(await prisma.ratingEvent.count()).toBe(0);expect(await prisma.activeDuelSeat.count()).toBe(2);
    await prisma.profile.create({data:{userId:b}});await forfeitDuel(b,id);
    expect(await prisma.ratingEvent.count()).toBe(2);
  });
  it("records a draw with no rating change and settles accepted code by receipt",async()=>{
    const drawn=await match();
    await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '2 seconds',"deadlineAt"=clock_timestamp()-interval '1 second' WHERE id=${drawn}`;
    expect((await getDuel(a,drawn)).reason).toBe("timeout_draw");
    expect((await prisma.ratingEvent.findMany()).every(e=>e.delta===0)).toBe(true);
    const id=await match();await prisma.$executeRaw`UPDATE duel SET "startsAt"=clock_timestamp()-interval '1 second' WHERE id=${id}`;
    const problem=(await getDuel(a,id)).problem!;
    const source={slug:problem.slug,language:"python" as const,code:"# controlled fixture",mode:"submit" as const,duelId:id};
    const one=await createSubmission(a,{...source,idempotencyKey:randomUUID()}),two=await createSubmission(b,{...source,idempotencyKey:randomUUID()});
    await prisma.$executeRaw`UPDATE submission SET "receivedAt"=clock_timestamp()-interval '100 milliseconds' WHERE id=${one.id}`;
    await prisma.submission.update({where:{id:two.id},data:{status:"done",verdict:"accepted",finishedAt:new Date()}});
    expect((await getDuel(a,id)).state).toBe("active");
    await prisma.submission.update({where:{id:one.id},data:{status:"done",verdict:"accepted",finishedAt:new Date()}});
    expect((await getDuel(b,id)).winnerId).toBe(a);expect(await prisma.ratingEvent.count()).toBe(4);
  });
  it("paginates stable public rankings and respects hidden ratings without disclosing private fields",async()=>{
    const id=await match();await forfeitDuel(b,id);
    const first=await listRankings({...input,limit:1},a);
    expect(first.items[0].handle).toBe("ada");expect(first.items[0].isYou).toBe(true);expect(first.nextCursor).not.toBeNull();
    const second=await listRankings({...input,limit:1,cursor:first.nextCursor!},a);expect(second.items[0].handle).toBe("bob");
    expect(second.items[0].rank).toBe(2);
    await expect(listRankings({...input,q:"bob",cursor:first.nextCursor!})).rejects.toMatchObject({status:422});
    await prisma.profile.update({where:{userId:a},data:{showRating:false}});
    const hidden=await listRankings(input,b);expect(hidden.items.map(r=>r.handle)).toEqual(["bob"]);
    expect(JSON.stringify(hidden)).not.toMatch(/email|source|password|userId/);
    const response=await rankingsGet(bob.request("/api/v1/rankings?userId="+a));expect(response.status).toBe(422);
  });
  it("returns only the caller's real history and verifiable persisted achievements",async()=>{
    for(let i=0;i<3;i++){const id=await match();await forfeitDuel(b,id);}
    const history=await listMatches(a,{limit:2});expect(history.items).toHaveLength(2);expect(history.items.every(m=>m.outcome==="Win")).toBe(true);
    expect((await listMatches(a,{limit:2,cursor:history.nextCursor!})).items).toHaveLength(1);
    expect((await ratingHistory(b,{limit:20})).items.every(r=>r.delta<0)).toBe(true);
    const earned=await achievements(a);expect(earned.items.find(x=>x.id==="streak-3")?.unlocked).toBe(true);
    expect(earned.items.find(x=>x.id==="first-solve")?.unlocked).toBe(false);
    const count=await prisma.userAchievement.count();await achievements(a);expect(await prisma.userAchievement.count()).toBe(count);
    expect((await achievements(b)).items.find(x=>x.id==="ranked-win")?.unlocked).toBe(false);
    expect((await historyGet(new Client().request("/api/v1/me/matches"))).status).toBe(401);
    expect((await historyGet(ada.request("/api/v1/me/matches?userId="+b))).status).toBe(422);
  });
});
