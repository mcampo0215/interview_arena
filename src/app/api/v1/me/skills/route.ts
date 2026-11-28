import { json, parseQuery, requireUser, withApi } from "@/server/api/handler";
import { skillsQuerySchema } from "@/lib/validation/insights";
import { getSkills } from "@/server/services/insights";
export const GET = withApi(async (request, { requestId }) => {
  const user = await requireUser(request);
  parseQuery(request, skillsQuerySchema);
  return json(await getSkills(user.id), requestId);
});
