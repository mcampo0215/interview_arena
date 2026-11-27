import { withApi,requireUser,json } from "@/server/api/handler";
import { achievements } from "@/server/services/competition";
export const GET=withApi(async(request,{requestId})=>json(await achievements((await requireUser(request)).id),requestId));
