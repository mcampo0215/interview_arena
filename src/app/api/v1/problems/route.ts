import { decodeCursor, encodeCursor, problemListQuerySchema } from "@/lib/validation/problems";
import { ApiError, json, parseQuery, PUBLIC_CACHE, withApi } from "@/server/api/handler";
import { listCatalog, toSummary } from "@/server/services/problems";
import type { ProblemListDTO } from "@/types/api";

/** GET /api/v1/problems: public catalog with topic/difficulty/keyword filters and cursor pagination. */
export const GET = withApi(async (request, { requestId }) => {
  const query = parseQuery(request, problemListQuerySchema);
  const after = query.cursor === undefined ? -1 : decodeCursor(query.cursor);
  if (after === null) throw new ApiError(422, "validation_failed", "Invalid cursor.");

  const needle = query.q?.toLowerCase();
  const matches = (await listCatalog()).filter(
    (entry) =>
      entry.ordinal > after &&
      (!query.topic || entry.topic === query.topic) &&
      (!query.difficulty || entry.difficulty === query.difficulty) &&
      (!needle ||
        entry.title.toLowerCase().includes(needle) ||
        entry.topic.toLowerCase().includes(needle) ||
        entry.summary.toLowerCase().includes(needle)),
  );
  const page = matches.slice(0, query.limit);
  const body: ProblemListDTO = {
    items: page.map(toSummary),
    nextCursor: matches.length > page.length ? encodeCursor(page[page.length - 1].ordinal) : null,
  };
  return json(body, requestId, 200, PUBLIC_CACHE);
});
