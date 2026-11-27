import { withApi,json,ApiError } from "@/server/api/handler";
import { auth } from "@/server/auth/auth";
import { duelIdSchema } from "@/lib/validation/duel";
import { getTournament } from "@/server/services/tournament-queries";
export const GET=withApi<{params:Promise<{id:string}>}>(async(request,{requestId},route)=>{
 const id=duelIdSchema.safeParse((await route.params).id);
 if(!id.success)throw new ApiError(404,"not_found","Tournament not found.");
 const session=await auth.api.getSession({headers:request.headers});
 return json(await getTournament(session?.user.id,id.data),requestId);
});
