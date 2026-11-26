import { withApi, assertSameOrigin, requireUser, parseJson, json, ApiError } from "@/server/api/handler";
import { duelIdSchema, emptyDuelSchema } from "@/lib/validation/duel";
import { forfeitDuel, getDuel } from "@/server/services/duels";
export const POST = withApi<{ params: Promise<{ id: string }> }>(async (request, { requestId }, route) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const id = duelIdSchema.safeParse((await route.params).id);
  if (!id.success) throw new ApiError(404, "not_found", "Duel not found.");
  await parseJson(request, emptyDuelSchema);
  await forfeitDuel(user.id, id.data);
  return json(await getDuel(user.id, id.data), requestId);
});
