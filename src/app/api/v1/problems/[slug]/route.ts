import { problemSlugSchema } from "@/lib/validation/problems";
import { ApiError, json, PUBLIC_CACHE, withApi } from "@/server/api/handler";
import { getCatalogProblem } from "@/server/services/problems";
import type { ProblemDTO } from "@/types/api";

/** GET /api/v1/problems/:slug: public statement, displayed samples, starter code, and the hidden test count. */
export const GET = withApi<RouteContext<"/api/v1/problems/[slug]">>(async (_request, { requestId }, { params }) => {
  const { slug } = await params;
  const problem = problemSlugSchema.safeParse(slug).success ? await getCatalogProblem(slug) : null;
  if (!problem) throw new ApiError(404, "not_found", "Problem not found.");
  const body: ProblemDTO = problem;
  return json(body, requestId, 200, PUBLIC_CACHE);
});
