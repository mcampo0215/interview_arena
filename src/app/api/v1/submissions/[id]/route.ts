import { withApi, requireUser, json, ApiError } from "@/server/api/handler";
import { getSubmission } from "@/server/services/submissions";
export const GET = withApi<{ params: Promise<{ id: string }> }>(async (request, { requestId }, route) => {
  const user = await requireUser(request);
  const { id } = await route.params;
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new ApiError(404, "not_found", "Submission not found.");
  return json(await getSubmission(user.id, id), requestId);
});
