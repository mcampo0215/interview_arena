import { withApi,assertSameOrigin,requireUser,json,ApiError } from "@/server/api/handler";
import { duelIdSchema } from "@/lib/validation/duel";
import { cancelQueue } from "@/server/services/ranked-queue";
export const DELETE=withApi<{params:Promise<{id:string}>}>(async(request,{requestId},route)=>{
  assertSameOrigin(request);
  const user=await requireUser(request);
  const id=duelIdSchema.safeParse((await route.params).id);
  if(!id.success)throw new ApiError(404,"not_found","Queue entry not found.");
  return json(await cancelQueue(user.id,id.data),requestId);
});
