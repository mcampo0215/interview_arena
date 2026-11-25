import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { ZodType } from "zod";
import type { ApiErrorBody, ApiErrorCode } from "@/types/api";
import { auth } from "@/server/auth/auth";
import { isDatabaseUnavailable } from "@/server/db/client";
import { env } from "@/server/env";

const MAX_JSON_BYTES = 16 * 1024;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const BASE_HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff" } as const;

/** Cache policy for public, non-personalized responses. */
export const PUBLIC_CACHE = "public, max-age=60, stale-while-revalidate=300";

export function json<T>(body: T, requestId: string, status = 200, cacheControl?: string): Response {
  return Response.json(body, {
    status,
    headers: { ...BASE_HEADERS, ...(cacheControl ? { "cache-control": cacheControl } : {}), "x-request-id": requestId },
  });
}

function errorResponse(error: ApiError, requestId: string): Response {
  const body: ApiErrorBody = {
    error: { code: error.code, message: error.message, requestId, ...(error.details ? { details: error.details } : {}) },
  };
  const response = json(body, requestId, error.status);
  if (error.status === 429 || error.status === 503) response.headers.set("retry-after", "60");
  return response;
}

type Handler<Route> = (request: Request, context: { requestId: string }, route: Route) => Promise<Response>;

/** Wraps a route handler with a request ID, standard error bodies, and redacted logging. */
export function withApi<Route = unknown>(handler: Handler<Route>): (request: Request, route?: Route) => Promise<Response> {
  return async (request, route) => {
    const requestId = crypto.randomUUID();
    try {
      return await handler(request, { requestId }, route as Route);
    } catch (error) {
      // Next.js signals dynamic rendering, notFound(), etc. by throwing; those must propagate.
      unstable_rethrow(error);
      if (error instanceof ApiError) return errorResponse(error, requestId);
      if (isDatabaseUnavailable(error)) {
        console.error(`[api] ${requestId} database unavailable (is WSL/PostgreSQL running?)`);
        return errorResponse(new ApiError(503, "service_unavailable", "The service is temporarily unavailable."), requestId);
      }
      // Error types only; diagnostic messages can contain submitted source.
      console.error(`[api] ${requestId} unhandled ${error instanceof Error ? error.name : typeof error}`);
      // Never log raw errors: database diagnostics can include submitted source.
      return errorResponse(new ApiError(500, "internal_error", "Something went wrong."), requestId);
    }
  };
}

/** Rejects cookie-authenticated mutations that do not come from this app's own origin (CSRF defence). */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(env.BETTER_AUTH_URL).origin) {
    throw new ApiError(403, "forbidden_origin", "Cross-origin requests are not allowed.");
  }
}

export async function requireUser(request: Request): Promise<{ id: string }> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) throw new ApiError(401, "unauthenticated", "Sign in to continue.");
  return { id: session.user.id };
}

export async function parseJson<T>(request: Request, schema: ZodType<T>, maxBytes = MAX_JSON_BYTES): Promise<T> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "unsupported_media_type", "Send a JSON body.");
  }
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          throw new ApiError(413, "payload_too_large", "Request body is too large.");
        }
        chunks.push(part.value);
      }
    } finally { reader.releaseLock(); }
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const text = new TextDecoder().decode(bytes);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ApiError(400, "bad_request", "Malformed JSON.");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join(".") || "(body)",
      message: issue.message,
    }));
    throw new ApiError(422, "validation_failed", "Some fields are invalid.", details);
  }
  return result.data;
}

/** Validates URL query parameters; unknown parameters are rejected so typos are not silently ignored. */
export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const params = new URL(request.url).searchParams;
  const raw: Record<string, string> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    if (values.length > 1) throw new ApiError(422, "validation_failed", `Repeat "${key}" at most once.`);
    raw[key] = values[0];
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({ path: issue.path.join(".") || "(query)", message: issue.message }));
    throw new ApiError(422, "validation_failed", "Some query parameters are invalid.", details);
  }
  return result.data;
}
