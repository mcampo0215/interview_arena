import { json, parseQuery, withApi } from "@/server/api/handler";
import { skillsQuerySchema } from "@/lib/validation/insights";
import { getHome } from "@/server/services/home";
export const GET = withApi(async (request, { requestId }) => {
  parseQuery(request, skillsQuerySchema);
  return json(await getHome(), requestId, 200, "public, max-age=15, stale-while-revalidate=30");
});
