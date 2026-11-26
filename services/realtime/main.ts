import { main } from "./server";
main().catch(() => { console.error("[realtime] startup failed; check database and port 3001"); process.exitCode = 1; });
