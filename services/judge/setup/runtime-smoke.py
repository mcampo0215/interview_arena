"""Install the pinned runtime artifact and run BENIGN compatibility checks only.
Requires explicit system-setup approval. Never evaluates user submissions.
"""
import json
import os
from pathlib import Path
import subprocess

BASE = Path("/opt/interviewarena-judge")
DIGEST = "sha256:9aaa474097d094040649f2162a627c0049b408f52138d980916788d80f04802f"
assert os.environ.get("WSL_DISTRO_NAME") == "InterviewArenaJudge"
assert os.getuid() == 0
assert not os.path.ismount("/mnt/c")
if (BASE / "runtime").exists():
    raise SystemExit("Runtime already exists; refusing to overwrite.")
def run(args, **kwargs):
    return subprocess.run(args, check=True, timeout=300, **kwargs)
run(["skopeo", "copy", "--override-os", "linux", "--override-arch", "amd64",
     "docker://docker.io/library/python@" + DIGEST, "oci:" + str(BASE / "image") + ":python"])
run(["umoci", "unpack", "--image", str(BASE / "image") + ":python", str(BASE / "runtime")])
(BASE / "runtime-image-digest").write_text(DIGEST + "\n")
bundle = BASE / "smoke"
bundle.mkdir(mode=0o700)
generated = subprocess.check_output(["runsc", "spec"], cwd=bundle, timeout=10)
config = json.loads((bundle / "config.json").read_text())
config["root"] = {"path": str(BASE / "runtime/rootfs"), "readonly": True}
config["process"].update({
    "terminal": False, "user": {"uid": 65534, "gid": 65534},
    "args": ["/usr/local/bin/python3", "-I", "-S", "-B", "-c",
             "import json,os,sys; print(json.dumps({'python':sys.version.split()[0], 'uid':os.getuid(), 'host_mount':os.path.exists('/mnt/c'), 'gvisor':os.path.exists('/proc/gvisor/kernel_is_gvisor')}))"],
    "env": ["PATH=/usr/local/bin:/usr/bin:/bin", "LANG=C.UTF-8"],
    "cwd": "/tmp", "noNewPrivileges": True,
    "capabilities": {k: [] for k in ("bounding","effective","inheritable","permitted","ambient")},
    "rlimits": [{"type": "RLIMIT_NOFILE", "hard": 64, "soft": 64},
                {"type": "RLIMIT_CORE", "hard": 0, "soft": 0}],
})
config["mounts"] = [
    {"destination": "/proc", "type": "proc", "source": "proc", "options": ["nosuid", "noexec", "nodev"]},
    {"destination": "/tmp", "type": "tmpfs", "source": "tmpfs", "options": ["nosuid", "noexec", "nodev", "size=16777216", "mode=1777"]},
    {"destination": "/dev", "type": "tmpfs", "source": "tmpfs", "options": ["nosuid", "noexec", "mode=755", "size=1048576"]},
]
config["linux"]["resources"] = {"memory": {"limit": 268435456, "swap": 268435456},
    "pids": {"limit": 64}, "cpu": {"quota": 100000, "period": 100000}}
config["linux"]["cgroupsPath"] = "/interviewarena-smoke"
config["linux"]["seccomp"] = {"defaultAction": "SCMP_ACT_ALLOW", "syscalls": [
    {"names": ["clone", "clone3", "fork", "vfork", "ptrace", "mount", "unshare", "setns", "socket", "bpf", "userfaultfd", "perf_event_open", "keyctl"], "action": "SCMP_ACT_ERRNO", "errnoRet": 1}]}
(bundle / "config.json").write_text(json.dumps(config))
args = ["runsc", "--root=/run/interviewarena-smoke", "--platform=systrap", "--network=none",
        "--directfs=false", "--overlay2=none", "--oci-seccomp", "--gvisor-marker-file",
        "--host-settings=ignore"]
try:
    result = subprocess.run(args + ["run", "--bundle=" + str(bundle), "compatibility"],
                            capture_output=True, text=True, timeout=20)
    print(result.stdout)
    print(result.stderr)
    result.check_returncode()
    info = json.loads(result.stdout)
    assert info["uid"] == 65534 and not info["host_mount"] and info["gvisor"]
    assert info["python"].startswith("3.14.")
    print("BENIGN COMPATIBILITY PASS; hostile-code security tests and API activation are still pending.")
finally:
    subprocess.run(args + ["delete", "--force", "compatibility"], capture_output=True, timeout=10)
