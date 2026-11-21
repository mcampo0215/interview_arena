import { updateMeSchema } from "@/lib/validation/profile";
import { ApiError, assertSameOrigin, json, parseJson, requireUser, withApi } from "@/server/api/handler";
import { getMe, updateMe } from "@/server/services/profile";

/** GET /api/v1/me: the signed-in user's own profile. */
export const GET = withApi(async (request, { requestId }) => {
  const user = await requireUser(request);
  const me = await getMe(user.id);
  if (!me) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  return json(me, requestId);
});

/** PATCH /api/v1/me: update display name, avatar color, or rating visibility. Identity comes only from the session. */
export const PATCH = withApi(async (request, { requestId }) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const input = await parseJson(request, updateMeSchema);
  const me = await updateMe(user.id, input);
  if (!me) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  return json(me, requestId);
});
