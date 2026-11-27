import { withApi,assertSameOrigin,requireUser,parseJson,json,ApiError } from "@/server/api/handler";
import { duelIdSchema,emptyDuelSchema } from "@/lib/validation/duel";
import { checkInTournament } from "@/server/services/tournaments";
export const POST=withApi<{params:Promise<{id:string}>}>(async(request,{requestId},route)=>{
 assertSameOrigin(request);const user=await requireUser(request);
 const id=duelIdSchema.safeParse((await route.params).id);
 if(!id.success)throw new ApiError(404,"not_found","Tournament not found.");
 await parseJson(request,emptyDuelSchema);
 return json(await checkInTournament(user.id,id.data),requestId);
});
