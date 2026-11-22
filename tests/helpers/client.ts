import { GET as getMe, PATCH as patchMe } from "@/app/api/v1/me/route";
import { auth } from "@/server/auth/auth";
import { prisma } from "@/server/db/client";

export const ORIGIN = "http://localhost:3000";
let ipCounter = 1;

/** A minimal browser stand-in: one cookie jar and a stable client IP. Each instance is an independent session. */
export class Client {
  private cookies = new Map<string, string>();
  readonly ip = `203.0.113.${ipCounter++}`;

  private store(response: Response) {
    for (const header of response.headers.getSetCookie()) {
      const [pair, ...attributes] = header.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      const expired = attributes.some((attribute) => /max-age=0\b/i.test(attribute.trim())) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  headers(extra: Record<string, string> = {}): Headers {
    const headers = new Headers({ "x-forwarded-for": this.ip, ...extra });
    if (this.cookies.size) headers.set("cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
    return headers;
  }

  request(path: string, init: RequestInit = {}): Request {
    const headers = this.headers();
    new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    return new Request(`${ORIGIN}${path}`, { ...init, headers });
  }

  async auth(path: string, body?: unknown): Promise<Response> {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: "POST",
        headers: this.headers({ "content-type": "application/json", origin: ORIGIN }),
        body: JSON.stringify(body ?? {}),
      }),
    );
    this.store(response);
    return response;
  }

  signUp(handle: string, overrides: Record<string, string> = {}) {
    return this.auth("/sign-up/email", {
      email: `${handle}@example.test`,
      password: "correct horse battery",
      name: `Player ${handle}`,
      handle,
      ...overrides,
    });
  }

  getMe() {
    return getMe(this.request("/api/v1/me"));
  }

  patchMe(body: unknown, { origin = ORIGIN, contentType = "application/json" } = {}) {
    const headers = this.headers({ "content-type": contentType });
    if (origin) headers.set("origin", origin);
    return patchMe(
      new Request(`${ORIGIN}/api/v1/me`, {
        method: "PATCH",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  }
}

/** Clears user-owned data between tests. The seeded problem catalog is left intact. */
export async function resetUsers() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "user_problem_progress", "profile", "session", "account", "verification", "rateLimit", "user" RESTART IDENTITY CASCADE',
  );
}
