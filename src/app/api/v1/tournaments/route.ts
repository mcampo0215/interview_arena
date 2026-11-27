import { withApi,parseQuery,json } from "@/server/api/handler";
import { auth } from "@/server/auth/auth";
import { tournamentListSchema } from "@/lib/validation/tournament";
import { listTournaments } from "@/server/services/tournament-queries";
export const GET=withApi(async(request,{requestId})=>{
 const session=await auth.api.getSession({headers:request.headers});
 return json(await listTournaments(session?.user.id,parseQuery(request,tournamentListSchema)),requestId);
});
