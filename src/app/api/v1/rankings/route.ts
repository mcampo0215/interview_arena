import { withApi,parseQuery,json } from "@/server/api/handler";
import { auth } from "@/server/auth/auth";
import { rankingsSchema } from "@/lib/validation/competition";
import { listRankings } from "@/server/services/competition";
export const GET=withApi(async(request,{requestId})=>{
  const input=parseQuery(request,rankingsSchema);
  const session=await auth.api.getSession({headers:request.headers});
  return json(await listRankings(input,session?.user.id),requestId);
});
