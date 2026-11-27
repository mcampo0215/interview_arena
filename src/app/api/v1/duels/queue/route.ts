import { withApi,assertSameOrigin,requireUser,requireSession,parseJson,json,ApiError } from "@/server/api/handler";
import { queueSchema } from "@/lib/validation/competition";
import { enqueueRanked,getQueue } from "@/server/services/ranked-queue";
export const POST=withApi(async(request,{requestId})=>{
  assertSameOrigin(request);
  const session=await requireSession(request);
  const input=await parseJson(request,queueSchema);
  return json(await enqueueRanked(session.user.id,session.session.id,input.difficulty,input.idempotencyKey),requestId);
});
export const GET=withApi(async(request,{requestId})=>{
  const user=await requireUser(request);
  try{return json(await getQueue(user.id),requestId);}
  catch(e){if(e instanceof ApiError&&e.status===404)return json(null,requestId);throw e;}
});
