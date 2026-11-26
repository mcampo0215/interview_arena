import { withApi, requireUser, json } from "@/server/api/handler";
import { currentDuel } from "@/server/services/duels";
export const GET = withApi(async (request, { requestId }) => json(await currentDuel((await requireUser(request)).id), requestId));
