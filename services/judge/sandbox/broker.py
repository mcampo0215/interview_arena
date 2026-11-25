"""Root-owned, fixed-policy gVisor launcher. UNIX socket accepts only ia-judge.
Never imports submission code; expected answers and credentials never enter this process.
"""
import hashlib
import json
import os
from pathlib import Path
import pwd
import selectors
import shutil
import socket
import struct
import subprocess
import time
import uuid

BASE = Path("/opt/interviewarena-judge")
STATE = Path("/run/interviewarena-judge")
ROOTFS = BASE / "runtime/rootfs"
CGROUP = None
RUNTIME = ["runsc", "--root=" + str(STATE / "runsc"), "--platform=systrap",
           "--network=none", "--directfs=false", "--overlay2=none", "--oci-seccomp",
           "--host-uds=none", "--host-fifo=none", "--host-settings=ignore"]
MAX_REQUEST = 4 * 1024 * 1024
POLICY = "gvisor-python-v1"
DIGEST = (BASE / "runtime-image-digest").read_text().strip()
ALLOWED = {"operation", "code", "args", "argTypes", "argOrder", "entryPoint", "returnType", "runtimeVersion", "policy"}
def version():
    h = hashlib.sha256()
    for file in [Path(__file__), ROOTFS / "_arena/entry.py", ROOTFS / "_arena/codec.py", BASE / "comparator.py", BASE / "check-output.py"]:
        h.update(file.read_bytes())
    h.update(subprocess.check_output(["runsc", "--version"], timeout=5))
    h.update(DIGEST.encode())
    return h.hexdigest()
VERSION = version()

def config():
    return {
        "ociVersion": "1.2.0",
        "root": {"path": str(ROOTFS), "readonly": True},
        "hostname": "judge",
        "process": {"terminal": False, "user": {"uid": 65534, "gid": 65534},
            "args": ["/usr/local/bin/python3", "-I", "-S", "-B", "/_arena/entry.py"],
            "env": ["PATH=/usr/local/bin:/usr/bin:/bin", "LANG=C.UTF-8"],
            "cwd": "/tmp", "noNewPrivileges": True,
            "capabilities": {k: [] for k in ["bounding", "effective", "inheritable", "permitted", "ambient"]},
            "rlimits": [{"type": "RLIMIT_NOFILE", "soft": 64, "hard": 64},
                        {"type": "RLIMIT_CORE", "soft": 0, "hard": 0},
                        {"type": "RLIMIT_FSIZE", "soft": 1048576, "hard": 1048576},
                        {"type": "RLIMIT_AS", "soft": 268435456, "hard": 268435456}]},
        "mounts": [
            {"destination": "/proc", "type": "proc", "source": "proc", "options": ["nosuid", "nodev", "noexec"]},
            {"destination": "/dev", "type": "tmpfs", "source": "tmpfs", "options": ["nosuid", "noexec", "size=1048576", "mode=755"]},
            {"destination": "/tmp", "type": "tmpfs", "source": "tmpfs", "options": ["nosuid", "nodev", "noexec", "size=16777216", "mode=1777"]}],
        "linux": {
            "namespaces": [{"type": n} for n in ["pid", "network", "ipc", "uts", "mount"]],
            "resources": {"memory": {"limit": 268435456, "swap": 268435456},
                          "pids": {"limit": 64}, "cpu": {"quota": 100000, "period": 100000}},
            "maskedPaths": ["/proc/kcore", "/proc/keys", "/proc/timer_list", "/proc/sysrq-trigger"],
            "readonlyPaths": ["/proc/sys", "/proc/irq", "/proc/bus", "/proc/fs"],
            "seccomp": {"defaultAction": "SCMP_ACT_ALLOW", "syscalls": [
                {"names": ["clone", "clone3", "fork", "vfork", "socket", "socketpair",
                           "ptrace", "mount", "umount2", "unshare", "setns", "bpf",
                           "userfaultfd", "perf_event_open", "keyctl", "reboot", "io_uring_setup"],
                 "action": "SCMP_ACT_ERRNO", "errnoRet": 1}]}}}

def read_number(file, name=None):
    try:
        text = file.read_text()
        return int(text) if name is None else int(dict(line.split() for line in text.splitlines())[name])
    except (FileNotFoundError, KeyError):
        return 0

def validate(request):
    if not isinstance(request, dict) or set(request) != ALLOWED or request["operation"] != "execute":
        raise ValueError("Invalid request")
    if request["runtimeVersion"] != VERSION or request["policy"] != POLICY:
        raise ValueError("Runtime policy mismatch")
    if not isinstance(request["code"], str) or len(request["code"].encode()) > 32768:
        raise ValueError("Invalid source")
    if not isinstance(request["args"], dict) or not isinstance(request["argTypes"], dict):
        raise ValueError("Invalid arguments")
    if not isinstance(request["argOrder"], list) or not all(isinstance(n, str) and n.isidentifier() for n in request["argOrder"]):
        raise ValueError("Invalid argument order")
    if not isinstance(request["entryPoint"], str) or not request["entryPoint"].isidentifier():
        raise ValueError("Invalid entry point")
    if request["returnType"] not in ("json", "node_or_int") or any(t != "tree" for t in request["argTypes"].values()):
        raise ValueError("Invalid codec")

def execute(request):
    validate(request)
    identity = "case-" + uuid.uuid4().hex
    bundle = STATE / identity
    group = CGROUP / identity
    bundle.mkdir(mode=0o700)
    spec = config()
    spec["linux"]["cgroupsPath"] = "/" + str((group / "runtime").relative_to("/sys/fs/cgroup"))
    (bundle / "config.json").write_text(json.dumps(spec))
    read_fd, write_fd = os.pipe()
    selector = selectors.DefaultSelector()
    output = {"result": bytearray(), "stdout": bytearray(), "stderr": bytearray()}
    payload = memoryview(json.dumps(request, allow_nan=False).encode())
    reason = None
    process = None
    started = time.monotonic()
    usage = memory = 0
    try:
        # Keep the parent group under supervisor ownership so final CPU/OOM evidence survives runsc teardown.
        group.mkdir()
        (group / "memory.max").write_text("268435456")
        (group / "memory.swap.max").write_text("0")
        (group / "pids.max").write_text("64")
        (group / "cpu.max").write_text("100000 100000")
        (group / "cgroup.subtree_control").write_text("+cpu +memory +pids")
        process = subprocess.Popen(RUNTIME + ["run", "--bundle=" + str(bundle),
            "--pass-fd=" + str(write_fd) + ":3", identity],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            pass_fds=(write_fd,), start_new_session=True,
            env={"PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"})
        os.close(write_fd)
        write_fd = -1
        for stream, label in [(process.stdout, "stdout"), (process.stderr, "stderr"), (read_fd, "result")]:
            fd = stream if isinstance(stream, int) else stream.fileno()
            os.set_blocking(fd, False)
            selector.register(fd, selectors.EVENT_READ, label)
        os.set_blocking(process.stdin.fileno(), False)
        selector.register(process.stdin, selectors.EVENT_WRITE, "input")
        while selector.get_map():
            elapsed = time.monotonic() - started
            usage = max(usage, read_number(group / "cpu.stat", "usage_usec"))
            memory = max(memory, read_number(group / "memory.peak"))
            if read_number(group / "memory.events", "oom_kill"):
                reason = "memory_limit"
                break
            if elapsed > 5 or usage > 2_000_000:
                reason = "time_limit"
                break
            for key, event in selector.select(0.01):
                if key.data == "input":
                    try:
                        count = os.write(key.fd, payload[:16384])
                        payload = payload[count:]
                    except BrokenPipeError:
                        payload = payload[len(payload):]
                    if not payload:
                        selector.unregister(key.fileobj)
                        process.stdin.close()
                else:
                    data = os.read(key.fd, 65536)
                    if not data:
                        selector.unregister(key.fd)
                    else:
                        output[key.data].extend(data)
                        if len(output["stdout"]) + len(output["stderr"]) > 65536 or len(output["result"]) > 1048576:
                            reason = "runtime_error"
                            break
            if reason:
                break
        if reason and group.exists():
            (group / "cgroup.kill").write_text("1")
        if process.poll() is None:
            try:
                process.wait(timeout=1 if reason else max(0.01, 5 - (time.monotonic() - started)))
            except subprocess.TimeoutExpired:
                reason = reason or "time_limit"
        usage = max(usage, read_number(group / "cpu.stat", "usage_usec"))
        memory = max(memory, read_number(group / "memory.peak"))
        if read_number(group / "memory.events", "oom_kill"):
            reason = "memory_limit"
        if reason:
            return {"kind": reason, "timeMs": usage // 1000, "memoryBytes": memory, "oomKills": read_number(group / "memory.events", "oom_kill"), "runtimeVersion": VERSION, "policy": POLICY}
        if process.returncode != 0 and not output["result"].startswith(b'{"kind":"started"}\n'):
            # Missing/malformed execution is not a user failure unless there is evidence Python ran.
            return {"kind": "internal_error", "timeMs": usage // 1000, "runtimeVersion": VERSION, "policy": POLICY}
        try:
            marker, raw_result = bytes(output["result"]).split(b"\n", 1)
            if marker != b'{"kind":"started"}':
                raise ValueError()
            result = json.loads(raw_result)
            if not isinstance(result, dict) or result.get("kind") not in ("result", "compile_error", "runtime_error", "memory_limit"):
                raise ValueError()
            kind = result["kind"]
            if kind == "result":
                result = {"kind": kind, "actualJson": json.dumps(result["actual"], allow_nan=False, separators=(",", ":"))}
            elif kind == "compile_error":
                line, column = result.get("line"), result.get("column")
                if line is not None and (type(line) is not int or not 1 <= line <= 100000):
                    raise ValueError()
                if column is not None and (type(column) is not int or not 0 <= column <= 100000):
                    raise ValueError()
                result = {"kind": kind, "line": line, "column": column}
            else:
                result = {"kind": kind}
        except (ValueError, TypeError, KeyError, RecursionError, OverflowError):
            result = {"kind": "runtime_error"}
        return {**result, "stdout": output["stdout"].decode(errors="replace"),
                "stderr": output["stderr"].decode(errors="replace"),
                "timeMs": usage // 1000, "memoryBytes": memory, "runtimeVersion": VERSION, "policy": POLICY}
    finally:
        selector.close()
        if write_fd >= 0:
            os.close(write_fd)
        os.close(read_fd)
        # Cleanup is mandatory. A failed cleanup aborts the broker instead of admitting more work.
        try:
            subprocess.run(RUNTIME + ["kill", identity, "KILL"], capture_output=True, timeout=3)
            subprocess.run(RUNTIME + ["delete", "--force", identity], capture_output=True, timeout=5)
            if process and process.poll() is None:
                process.kill()
                process.wait(timeout=2)
            if group.exists():
                (group / "cgroup.kill").write_text("1")
                until = time.monotonic() + 2
                while read_number(group / "cgroup.events", "populated") and time.monotonic() < until:
                    time.sleep(0.01)
                if read_number(group / "cgroup.events", "populated"):
                    os._exit(70)
                for child in sorted(group.rglob("*"), reverse=True):
                    if child.is_dir():
                        child.rmdir()
                group.rmdir()
        except Exception:
            os._exit(70)
        shutil.rmtree(bundle)

def main():
    assert os.getuid() == 0 and os.environ.get("WSL_DISTRO_NAME") == "InterviewArenaJudge"
    STATE.mkdir(mode=0o755, exist_ok=True)
    for _ in range(100):
        if Path("/sys/fs/cgroup/cgroup.controllers").exists():
            break
        time.sleep(0.1)
    else:
        raise RuntimeError("cgroup v2 unavailable")
    global CGROUP
    own_path = Path("/sys/fs/cgroup" + Path("/proc/self/cgroup").read_text().strip().split("::", 1)[1])
    supervisor = own_path / "supervisor"
    supervisor.mkdir(exist_ok=True)
    (supervisor / "cgroup.procs").write_text(str(os.getpid()))
    (own_path / "cgroup.subtree_control").write_text("+cpu +memory +pids")
    CGROUP = own_path / "jobs"
    CGROUP.mkdir(exist_ok=True)
    (CGROUP / "cgroup.subtree_control").write_text("+cpu +memory +pids")
    # Reap remnants before accepting any new client after a service crash.
    for stale in CGROUP.iterdir():
        if stale.is_dir():
            (stale / "cgroup.kill").write_text("1")
            until = time.monotonic() + 2
            while read_number(stale / "cgroup.events", "populated") and time.monotonic() < until:
                time.sleep(0.01)
            if read_number(stale / "cgroup.events", "populated"):
                raise RuntimeError("Cleanup incomplete")
            for child in sorted(stale.rglob("*"), reverse=True):
                if child.is_dir():
                    child.rmdir()
            stale.rmdir()
    uid = pwd.getpwnam("ia-judge").pw_uid
    os.chown(STATE, 0, pwd.getpwnam("ia-judge").pw_gid)
    os.chmod(STATE, 0o750)
    socket_path = STATE / "broker.sock"
    socket_path.unlink(missing_ok=True)
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as server:
        server.bind(str(socket_path))
        os.chown(socket_path, uid, pwd.getpwnam("ia-judge").pw_gid)
        os.chmod(socket_path, 0o600)
        server.listen(4)
        while True:
            connection, _ = server.accept()
            with connection:
                connection.settimeout(5)
                _, peer_uid, _ = struct.unpack("3i", connection.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))
                if peer_uid != uid:
                    continue
                data = bytearray()
                try:
                    while len(data) <= MAX_REQUEST:
                        chunk = connection.recv(min(65536, MAX_REQUEST + 1 - len(data)))
                        if not chunk:
                            break
                        data.extend(chunk)
                    if len(data) > MAX_REQUEST:
                        raise ValueError()
                    request = json.loads(data)
                    if request == {"operation": "health"}:
                        reply = {"runtimeVersion": VERSION, "policy": POLICY, "imageDigest": DIGEST}
                    else:
                        reply = execute(request)
                    connection.sendall(json.dumps(reply, allow_nan=False).encode())
                except (ValueError, RecursionError, TimeoutError, BrokenPipeError, ConnectionResetError):
                    pass
                except Exception:
                    # Do not log payloads, paths, stdout or hidden inputs.
                    try:
                        connection.sendall(b'{"kind":"internal_error"}')
                    except OSError:
                        pass

if __name__ == "__main__":
    main()
