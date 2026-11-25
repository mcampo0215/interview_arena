import { withApi, assertSameOrigin, requireUser, parseJson, json } from "@/server/api/handler";
import { submissionSchema } from "@/lib/validation/submission";
import { createSubmission } from "@/server/services/submissions";
export const POST = withApi(async (request, { requestId }) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const input = await parseJson(request, submissionSchema, 64 * 1024);
  const result = await createSubmission(user.id, input);
  const response = json({ id: result.id, status: result.status }, requestId, result.replayed ? 200 : 202);
  response.headers.set("location", "/api/v1/submissions/" + result.id);
  return response;
});
