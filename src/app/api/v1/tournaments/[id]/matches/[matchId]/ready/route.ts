import { withApi,assertSameOrigin,requireUser,parseJson,json,ApiError } from "@/server/api/handler";
import { duelIdSchema,emptyDuelSchema } from "@/lib/validation/duel";
import { readyTournamentMatch } from "@/server/services/tournaments";
export const POST=withApi<{params:Promise<{id:string;matchId:string}>}>(async(request,{requestId},route)=>{
 assertSameOrigin(request);const user=await requireUser(request);
 const params=await route.params,id=duelIdSchema.safeParse(params.id),match=duelIdSchema.safeParse(params.matchId);
 if(!id.success||!match.success)throw new ApiError(404,"not_found","Tournament match not found.");
 await parseJson(request,emptyDuelSchema);
 return json(await readyTournamentMatch(user.id,id.data,match.data),requestId);
});
