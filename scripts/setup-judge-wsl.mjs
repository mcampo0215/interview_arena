// Run only after explicit approval of this system setup. Does not enable the web judge.
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

if (process.platform !== "win32") throw new Error("This bootstrap is for Windows WSL2.");
if (!process.argv.includes("--approved-system-setup")) {
  throw new Error("Review this script, then explicitly approve system setup before running with --approved-system-setup.");
}
const distro = "InterviewArenaJudge";
const location = path.join(process.env.LOCALAPPDATA, "InterviewArena", "JudgeWSL");
function wsl(args, input) {
  const result = spawnSync("wsl.exe", args, { input, windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  for (const stream of [result.stdout, result.stderr]) {
    if (stream?.length) process.stdout.write(stream.includes(0) ? stream.toString("utf16le") : stream.toString("utf8"));
  }
  if (result.error || result.status !== 0) throw new Error("WSL command failed; setup stopped.");
}
const listed = spawnSync("wsl.exe", ["--list", "--quiet"], { windowsHide: true });
if (listed.status !== 0) throw new Error("Cannot list WSL distributions.");
const names = listed.stdout.toString("utf16le").replaceAll("\0", "").split(/\r?\n/).map((s) => s.trim());
if (names.includes(distro) || existsSync(location)) {
  throw new Error("Judge distro or target directory already exists. Refusing to overwrite; inspect it before continuing.");
}
wsl(["--install", "Ubuntu-24.04", "--name", distro, "--location", location, "--version", "2", "--no-launch", "--web-download"]);
wsl(["-d", distro, "-u", "root", "--cd", "/", "--exec", "bash", "-s"], readFileSync(new URL("../services/judge/setup/prerequisites.sh", import.meta.url)));
wsl(["--terminate", distro]);
wsl(["-d", distro, "-u", "root", "--cd", "/", "--exec", "sh", "-c",
  "uname -r; runsc --version; cat /sys/fs/cgroup/cgroup.controllers; cat /etc/wsl.conf"]);
console.log("Prerequisites installed. Judge remains disabled; runtime image, launcher and security checks are still required.");
