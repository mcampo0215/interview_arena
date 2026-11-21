import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Auth } from "@/server/auth/auth";

// Same-origin client; the type-only import of Auth carries no server code into the browser bundle.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
});
