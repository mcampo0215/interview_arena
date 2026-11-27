import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";
import { prisma } from "@/server/db/client";
import { ApiError } from "@/server/api/errors";
import { tierFor } from "@/lib/rank";
import type { RankingsInput, RankingsDTO, MatchesDTO, RatingHistoryDTO, AchievementDTO, MatchDTO } from "@/lib/validation/competition";
function encode(value: unknown) { return Buffer.from(JSON.stringify(value)).toString("base64url"); }
function decode<T>(cursor: string | undefined, schema: z.ZodType<T>): T | null {
  if (!cursor) return null;
  try { return schema.parse(JSON.parse(Buffer.from(cursor,"base64url").toString("utf8"))); }
  catch { throw new ApiError(422,"validation_failed","Invalid pagination cursor."); }
}
export async function listRankings(input: RankingsInput, viewerId?: string): Promise<RankingsDTO> {
  const key = JSON.stringify([input.q,input.tier,input.sort]);
  const cursor = decode(input.cursor,z.strictObject({ key: z.string(), score: z.number().finite(), rating: z.number().int(), handle: z.string().max(20) }));
  if (cursor && cursor.key !== key) throw new ApiError(422,"validation_failed","Cursor does not match these filters.");
  const score = { rating: Prisma.sql`p.rating::double precision`, wins: Prisma.sql`s.wins::double precision`,
    streak: Prisma.sql`s.streak::double precision`, winrate: Prisma.sql`s.wins::double precision/GREATEST(1,s.wins+s.losses+s.draws)` }[input.sort];
  const bounds = { all: [0,2147483647], Bronze: [0,1299], Silver:[1300,1499], Gold:[1500,1699], Platinum:[1700,2147483647] }[input.tier];
  const after = cursor ? Prisma.sql`AND (score < ${cursor.score} OR (score = ${cursor.score} AND (rating < ${cursor.rating}
    OR (rating = ${cursor.rating} AND handle > ${cursor.handle}))))` : Prisma.empty;
  const rows = await prisma.$queryRaw<{ userId: string; handle: string; rating: number; wins: number; losses: number; draws: number; streak: number; rank: bigint; score: number; total: bigint }[]>(Prisma.sql`
    WITH public_players AS (
      SELECT u.id AS "userId",u.handle,p.rating,s.wins,s.losses,s.draws,s.streak,${score} AS score,
        row_number() OVER(ORDER BY p.rating DESC,u.handle ASC) AS rank
      FROM "user" u JOIN profile p ON p."userId"=u.id JOIN ranked_stats s ON s."userId"=u.id
      WHERE p."showRating"=true AND s.wins+s.losses+s.draws>0
    ), filtered AS (
      SELECT * FROM public_players WHERE rating BETWEEN ${bounds[0]} AND ${bounds[1]}
        AND position(lower(${input.q}) in lower(handle))>0
    )
    SELECT *, (SELECT count(*) FROM filtered) AS total FROM filtered WHERE true ${after}
    ORDER BY score DESC,rating DESC,handle ASC LIMIT ${input.limit+1}`);
  const page = rows.slice(0,input.limit), last = page.at(-1);
  return { items: page.map((r) => ({ handle:r.handle,rating:r.rating,wins:r.wins,losses:r.losses,draws:r.draws,streak:r.streak,
      rank:Number(r.rank),tier:tierFor(r.rating),isYou:r.userId===viewerId })),
    total:Number(rows[0]?.total ?? 0),
    nextCursor: rows.length>input.limit && last ? encode({key,score:last.score,rating:last.rating,handle:last.handle}) : null };
}
export async function listMatches(userId: string, input: { limit: number; cursor?: string }): Promise<MatchesDTO> {
  const cursor = decode(input.cursor,z.strictObject({ at:z.iso.datetime(),id:z.uuid() }));
  const rows = await prisma.duel.findMany({ where: { participants: { some: { userId } }, finishedAt: { not:null },
    ...(cursor ? { OR:[{ finishedAt:{lt:new Date(cursor.at)} },{ finishedAt:new Date(cursor.at),id:{lt:cursor.id} }] } : {}) },
    orderBy:[{finishedAt:"desc"},{id:"desc"}],take:input.limit+1,
    select:{id:true,kind:true,state:true,winnerId:true,startsAt:true,finishedAt:true,publicProblem:true,
      participants:{select:{userId:true,user:{select:{handle:true}}}}} });
  const page = rows.slice(0,input.limit), last = page.at(-1);
  const events = await prisma.ratingEvent.findMany({ where:{userId,duelId:{in:page.map(r=>r.id)}},select:{duelId:true,delta:true} });
  return { items:page.map(r=>{
    const problem=r.publicProblem as {slug:string;title:string};
    const outcome: MatchDTO["outcome"]=r.state==="cancelled"?"Cancelled":!r.winnerId?"Draw":r.winnerId===userId?"Win":"Loss";
    return {id:r.id,kind:r.kind,outcome,opponent:r.participants.find(p=>p.userId!==userId)?.user.handle??"No opponent",
      problemSlug:problem.slug,problemTitle:problem.title,finishedAt:r.finishedAt!.toISOString(),
      durationSec:r.startsAt?Math.max(0,Math.ceil((r.finishedAt!.getTime()-r.startsAt.getTime())/1000)):0,
      ratingDelta:events.find(e=>e.duelId===r.id)?.delta??0};
  }),nextCursor:rows.length>input.limit&&last?encode({at:last.finishedAt!.toISOString(),id:last.id}):null };
}
export async function ratingHistory(userId: string,input:{limit:number;cursor?:string}):Promise<RatingHistoryDTO> {
  const cursor=decode(input.cursor,z.strictObject({id:z.number().int().positive()}));
  const rows=await prisma.ratingEvent.findMany({where:{userId,...(cursor?{id:{lt:cursor.id}}:{})},orderBy:{id:"desc"},take:input.limit+1,
    select:{id:true,before:true,after:true,delta:true,outcome:true,createdAt:true}});
  const page=rows.slice(0,input.limit);
  return {items:page.map(({createdAt,...r})=>({...r,at:createdAt.toISOString()})),
    nextCursor:rows.length>input.limit?encode({id:page.at(-1)!.id}):null};
}
const definitions=[
  {id:"first-solve",title:"First Solution",description:"Solve a problem with an accepted Submit."},
  {id:"first-duel",title:"First Blood",description:"Finish your first real duel."},
  {id:"ranked-win",title:"Ranked Victory",description:"Win a ranked duel."},
  {id:"streak-3",title:"Hat Trick",description:"Win three ranked duels in a row."},
  {id:"gold",title:"Gold Standard",description:"Reach Gold in ranked play."},
  {id:"platinum",title:"Platinum Push",description:"Reach Platinum in ranked play."},
];
export async function achievements(userId:string):Promise<{items:AchievementDTO[]}> {
  const [solved,finished,stats,peak]=await Promise.all([
    prisma.userProblemProgress.count({where:{userId,status:"solved"}}),
    prisma.duel.count({where:{state:"completed",participants:{some:{userId}}}}),
    prisma.rankedStats.findUnique({where:{userId}}),
    prisma.ratingEvent.aggregate({where:{userId},_max:{after:true}}),
  ]);
  const earned=[solved>0,finished>0,(stats?.wins??0)>0,(stats?.bestWinStreak??0)>=3,(peak._max.after??1200)>=1500,(peak._max.after??1200)>=1700];
  await prisma.userAchievement.createMany({data:definitions.filter((_,i)=>earned[i]).map(d=>({userId,key:d.id})),skipDuplicates:true});
  const rows=await prisma.userAchievement.findMany({where:{userId},select:{key:true,earnedAt:true}});
  return {items:definitions.map(d=>({...d,unlocked:rows.some(r=>r.key===d.id),earnedAt:rows.find(r=>r.key===d.id)?.earnedAt.toISOString()??null}))};
}
