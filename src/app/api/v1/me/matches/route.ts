import { withApi,requireUser,parseQuery,json } from "@/server/api/handler";
import { pageSchema } from "@/lib/validation/competition";
import { listMatches } from "@/server/services/competition";
export const GET=withApi(async(request,{requestId})=>json(await listMatches((await requireUser(request)).id,parseQuery(request,pageSchema)),requestId));
