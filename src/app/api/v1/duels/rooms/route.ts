import { withApi, assertSameOrigin, requireUser, parseJson, json } from "@/server/api/handler";
import { roomSchema } from "@/lib/validation/duel";
import { createRoom } from "@/server/services/duels";
export const POST = withApi(async (request, { requestId }) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const input = await parseJson(request, roomSchema);
  return json(await createRoom(user.id, input), requestId, 201);
});
