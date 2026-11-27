import { withApi,assertSameOrigin,requireSession,parseJson,json,ApiError } from "@/server/api/handler";
import { duelIdSchema,emptyDuelSchema } from "@/lib/validation/duel";
import { heartbeatQueue } from "@/server/services/ranked-queue";
export const POST=withApi<{params:Promise<{id:string}>}>(async(request,{requestId},route)=>{
  assertSameOrigin(request);
  const session=await requireSession(request);
  const id=duelIdSchema.safeParse((await route.params).id);
  if(!id.success)throw new ApiError(404,"not_found","Queue entry not found.");
  await parseJson(request,emptyDuelSchema);
  return json(await heartbeatQueue(session.user.id,session.session.id,id.data),requestId);
});
