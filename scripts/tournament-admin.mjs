import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
if(!process.argv.includes("--approved-local-admin")){
 console.error("Explicit local organizer intent required: --approved-local-admin");process.exit(1);
}
if(existsSync(".env.local"))process.loadEnvFile(".env.local");
const child=spawn(process.execPath,["--conditions=react-server","--import","tsx","services/tournaments/admin.ts",...process.argv.slice(2)],
 {stdio:"inherit",windowsHide:true,env:process.env});
child.on("exit",code=>{process.exitCode=code??1;});
child.on("error",()=>{console.error("[tournaments] organizer command could not start");process.exitCode=1;});
