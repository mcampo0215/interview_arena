import { withApi,requireUser,parseQuery,json } from "@/server/api/handler";
import { pageSchema } from "@/lib/validation/competition";
import { ratingHistory } from "@/server/services/competition";
export const GET=withApi(async(request,{requestId})=>json(await ratingHistory((await requireUser(request)).id,parseQuery(request,pageSchema)),requestId));
