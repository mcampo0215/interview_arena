import { json, requireUser, withApi } from "@/server/api/handler";
import { listProgress } from "@/server/services/progress";
import type { ProgressDTO } from "@/types/api";

/** GET /api/v1/me/progress: the caller's own per-problem progress. Problems without an entry are "todo". */
export const GET = withApi(async (request, { requestId }) => {
  const user = await requireUser(request);
  const body: ProgressDTO = { items: await listProgress(user.id) };
  return json(body, requestId);
});
