import { spawn } from "node:child_process";
let keeper;
function keepAlive() {
  if (keeper) return;
  keeper = spawn("wsl.exe", ["-d", "InterviewArenaJudge", "-u", "ia-judge", "--cd", "/", "--exec", "sleep", "infinity"],
    { windowsHide: true, stdio: "ignore" });
  keeper.unref();
  process.on("exit", () => keeper?.kill());
}
function request(script, payload) {
  if (process.platform !== "win32") return Promise.reject(new Error("This runner requires Windows WSL2."));
  keepAlive();
  return new Promise((resolve, reject) => {
    const child = spawn("wsl.exe", ["-d", "InterviewArenaJudge", "-u", "ia-judge", "--cd", "/", "--exec", "python3", "-B", "/opt/interviewarena-judge/" + script],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    const chunks = [];
    let size = 0;
    let settled = false;
    const timer = setTimeout(() => { child.kill(); finish(new Error("Judge transport timeout.")); }, 12_000);
    function finish(error, value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error); else resolve(value);
    }
    child.on("error", () => finish(new Error("Judge transport failed.")));
    child.stdout.on("data", (chunk) => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) { child.kill(); finish(new Error("Judge transport size exceeded.")); }
      else chunks.push(chunk);
    });
    child.stderr.on("data", () => {}); // Never log raw diagnostics or hidden input.
    child.stdin.on("error", () => {});
    child.on("close", (code) => {
      if (code !== 0) { finish(new Error("Judge transport unavailable.")); return; }
      try { finish(null, JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch { finish(new Error("Judge transport protocol error.")); }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}
export const broker = (payload) => request("client.py", payload);
export const compareOutput = (payload) => request("check-output.py", payload);

