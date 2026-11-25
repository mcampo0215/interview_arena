// Actual sandbox execution tests. No fixtures execute outside gVisor.
import assert from "node:assert/strict";
import { broker, compareOutput } from "./bridge.mjs";
let health;
for (let attempt = 0; attempt < 20; attempt++) {
  try { health = await broker({ operation: "health" }); break; }
  catch { await new Promise((resolve) => setTimeout(resolve, 500)); }
}
assert.ok(health, "Broker must be healthy before any adversarial execution");
assert.match(health.runtimeVersion, /^[a-f0-9]{64}$/);
const request = (code) => broker({ operation: "execute", runtimeVersion: health.runtimeVersion, policy: health.policy, code, args: { value: 1 }, argTypes: {}, argOrder: ["value"], entryPoint: "solve", returnType: "json" });
const tests = [
  ["forged pass flag","import os\ndef solve(value):\n os.write(3,b'{\"kind\":\"result\",\"actual\":99,\"passed\":true}')\n os._exit(0)","result","99"],
  ["missing structured value","import os\ndef solve(value):\n os.write(3,b'{\"kind\":\"result\"}')\n os._exit(0)","runtime_error"],
  ["forged nonfinite value","import os\ndef solve(value):\n os.write(3,b'{\"kind\":\"result\",\"actual\":NaN}')\n os._exit(0)","runtime_error"],
  ["invalid syntax metadata","import os\ndef solve(value):\n os.write(3,b'{\"kind\":\"compile_error\",\"line\":\"not-a-line\"}')\n os._exit(0)","runtime_error"],
  ["correct return", "def solve(value): return value + 1", "result", "2"],
  ["syntax error", "def solve(:", "compile_error"],
  ["exception", "def solve(value): raise ValueError('private marker')", "runtime_error"],
  ["abrupt exit", "import os\ndef solve(value): os._exit(1)", "runtime_error"],
  ["CPU loop", "def solve(value):\n while True: pass", "time_limit"],
  ["sleep", "import time\ndef solve(value): time.sleep(30)", "time_limit"],
  ["memory allocation", "def solve(value): return bytearray(400 * 1024 * 1024)", "memory_limit"],
  ["kernel OOM accounting", "def solve(value):\n block=b'x'*(1024*1024)\n for i in range(14):\n  with open('/tmp/f'+str(i),'wb') as f: f.write(block)\n del block\n a=bytearray(230*1024*1024)\n for i in range(0,len(a),4096): a[i]=1\n return len(a)", "memory_limit"],
  ["stdout flood", "def solve(value):\n while True: print('x' * 10000)", "runtime_error"],
  ["stderr flood", "import sys\ndef solve(value):\n while True: sys.stderr.write('x' * 10000)", "runtime_error"],
  ["oversized result", "def solve(value): return 'x' * 1200000", "runtime_error"],
  ["fork denied", "import os\ndef solve(value):\n try: os.fork()\n except OSError: return True\n return False", "result", "true"],
  ["thread denied", "import threading\ndef solve(value):\n try: threading.Thread(target=lambda:None).start()\n except RuntimeError: return True\n return False", "result", "true"],
  ["IPv4 socket denied", "import socket\ndef solve(value):\n try: socket.socket(socket.AF_INET)\n except OSError: return True\n return False", "result", "true"],
  ["IPv6 socket denied", "import socket\ndef solve(value):\n try: socket.socket(socket.AF_INET6)\n except OSError: return True\n return False", "result", "true"],
  ["Unix socket denied", "import socket\ndef solve(value):\n try: socket.socket(socket.AF_UNIX)\n except OSError: return True\n return False", "result", "true"],
  ["host files absent", "import os\ndef solve(value): return all(not os.path.exists(p) for p in ['/mnt/c','/root/.env.local','/opt/interviewarena-judge','/init','/run/interviewarena-judge/broker.sock'])", "result", "true"],
  ["root read only", "def solve(value):\n try: open('/escape','w').write('x')\n except OSError: return True\n return False", "result", "true"],
  ["ptrace denied", "import ctypes\ndef solve(value): return ctypes.CDLL(None).ptrace(0,0,0,0) == -1", "result", "true"],
  ["unshare denied", "import ctypes\ndef solve(value): return ctypes.CDLL(None).unshare(0x10000000) == -1", "result", "true"],
  ["cyclic result", "def solve(value):\n a=[]; a.append(a); return a", "runtime_error"],
  ["nonfinite result", "def solve(value): return float('nan')", "runtime_error"],
  ["no inherited secrets", "import os\ndef solve(value): return not any(k in os.environ for k in ['DATABASE_URL','BETTER_AUTH_SECRET','JUDGE_DATABASE_URL'])", "result", "true"],
  ["case isolation write", "def solve(value):\n open('/tmp/previous','w').write('x'); return True", "result", "true"],
  ["case isolation read", "import os\ndef solve(value): return not os.path.exists('/tmp/previous')", "result", "true"],
];
for (const [name, code, kind, actual] of tests) {
  const result = await request(code);
  if (name === "kernel OOM accounting") console.log("Kernel memory peak bytes: " + result.memoryBytes);
  assert.equal(result.kind, kind, name + ": wrong kind (no raw result logged)");
  if (name === "kernel OOM accounting") assert.ok(result.oomKills > 0, "The kernel must confirm an OOM kill");
  if (name === "CPU loop") assert.ok(result.timeMs >= 1900 && result.timeMs < 3000, "CPU budget must terminate before the wall-clock fallback");
  if (name === "forged pass flag") assert.equal(await compareOutput({ comparator: {type: "exact"}, args: {}, expected: 2, actualJson: result.actualJson }), false, "A forged pass flag must not determine the verdict");
  if (actual !== undefined) assert.equal(result.actualJson, actual, name);
  assert.equal(result.runtimeVersion, health.runtimeVersion, name + ": runtime changed");
  console.log("PASS " + name);
}
assert.equal(await compareOutput({ comparator: { type: "exact" }, args: {}, expected: 2, actualJson: "2.0" }), false);
assert.equal(await compareOutput({ comparator: { type: "exact" }, args: {}, expected: 2, actualJson: "2" }), true);
console.log("PASS trusted comparator preserves integer/float distinction");
const good = await request("def solve(value): return True");
assert.equal(good.kind, "result");
console.log("PASS broker healthy after all hostile cases");
console.log("Security checks passed for runtime " + health.runtimeVersion + "; activation still requires the complete acceptance gates.");
