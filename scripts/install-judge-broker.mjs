// Installs only reviewed fixed files in InterviewArenaJudge. Requires explicit system approval.
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
if (!process.argv.includes("--approved-system-setup")) throw new Error("Explicit system setup approval required.");
const files = {
  "/opt/interviewarena-judge/broker.py": "services/judge/sandbox/broker.py",
  "/opt/interviewarena-judge/client.py": "services/judge/sandbox/client.py",
  "/opt/interviewarena-judge/check-output.py": "services/judge/sandbox/check-output.py",
  "/opt/interviewarena-judge/comparator.py": "judge/harness/compare.py",
  "/opt/interviewarena-judge/runtime/rootfs/_arena/entry.py": "services/judge/sandbox/entry.py",
  "/opt/interviewarena-judge/runtime/rootfs/_arena/codec.py": "judge/harness/codec.py",
  "/etc/systemd/system/interviewarena-judge.service": "services/judge/setup/interviewarena-judge.service",
};
const payload = Object.fromEntries(Object.entries(files).map(([target, source]) => [target, readFileSync(source, "utf8")]));
const encoded = Buffer.from(JSON.stringify(payload)).toString("base64");
const script = [
  "import base64,json,os,pathlib,subprocess",
  "assert os.getuid()==0 and os.environ.get('WSL_DISTRO_NAME')=='InterviewArenaJudge'",
  "files=json.loads(base64.b64decode('" + encoded + "'))",
  "for name,content in files.items():",
  " p=pathlib.Path(name); p.parent.mkdir(parents=True,exist_ok=True); p.write_text(content); p.chmod(0o644)",
  "subprocess.run(['systemctl','daemon-reload'],check=True)",
  "subprocess.run(['systemctl','enable','interviewarena-judge.service'],check=True)",
  "subprocess.run(['systemctl','restart','interviewarena-judge.service'],check=True)",
].join("\n");
const result = spawnSync("wsl.exe", ["-d","InterviewArenaJudge","-u","root","--cd","/","--exec","python3","-"],
  { input: script, windowsHide: true, encoding: "utf8", maxBuffer: 1024 * 1024 });
process.stdout.write(result.stdout ?? "");
process.stderr.write(result.stderr ?? "");
if (result.status !== 0) throw new Error("Broker installation failed.");
console.log("Broker installed. The web submission gate remains disabled.");
