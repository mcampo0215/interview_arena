import { withApi,assertSameOrigin,requireUser,parseJson,json,ApiError } from "@/server/api/handler";
import { duelIdSchema,emptyDuelSchema } from "@/lib/validation/duel";
import { registerTournament,withdrawTournament } from "@/server/services/tournaments";
type Context={params:Promise<{id:string}>};
function action(fn:typeof registerTournament){
 return withApi<Context>(async(request,{requestId},route)=>{
  assertSameOrigin(request);const user=await requireUser(request);
  const id=duelIdSchema.safeParse((await route.params).id);
  if(!id.success)throw new ApiError(404,"not_found","Tournament not found.");
  await parseJson(request,emptyDuelSchema);
  return json(await fn(user.id,id.data),requestId);
 });
}
export const POST=action(registerTournament);
export const DELETE=action(withdrawTournament);
