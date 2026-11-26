import { withApi, requireUser, json, ApiError } from "@/server/api/handler";
import { duelIdSchema } from "@/lib/validation/duel";
import { getDuel } from "@/server/services/duels";
export const GET = withApi<{ params: Promise<{ id: string }> }>(async (request, { requestId }, route) => {
  const user = await requireUser(request);
  const id = duelIdSchema.safeParse((await route.params).id);
  if (!id.success) throw new ApiError(404, "not_found", "Duel not found.");
  return json(await getDuel(user.id, id.data), requestId);
});
