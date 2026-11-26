import { withApi, assertSameOrigin, requireUser, parseJson, json, ApiError } from "@/server/api/handler";
import { emptyDuelSchema, inviteSchema } from "@/lib/validation/duel";
import { joinRoom } from "@/server/services/duels";
export const POST = withApi<{ params: Promise<{ code: string }> }>(async (request, { requestId }, route) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const code = inviteSchema.safeParse((await route.params).code);
  if (!code.success) throw new ApiError(404, "not_found", "Invite unavailable or expired.");
  await parseJson(request, emptyDuelSchema);
  return json(await joinRoom(user.id, code.data), requestId);
});
