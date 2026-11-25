"""Runs only INSIDE gVisor. Every emitted byte is untrusted by the supervisor."""
import json
import os
import sys
sys.path.insert(0, "/_arena")
from codec import TreeNode, decode_args, normalize_result

def emit(value):
    data = json.dumps(value, allow_nan=False, separators=(",", ":")).encode()
    remaining = memoryview(data)
    while remaining:
        written = os.write(3, remaining)
        remaining = remaining[written:]

os.write(3, b'{"kind":"started"}\n')
request = json.load(sys.stdin)
scope = {"__name__": "submission", "TreeNode": TreeNode}
try:
    compiled = compile(request["code"], "submission.py", "exec")
except SyntaxError as exc:
    emit({"kind": "compile_error", "line": exc.lineno, "column": exc.offset})
    raise SystemExit(0)
try:
    exec(compiled, scope)
    args = decode_args(request["args"], request["argTypes"], scope.get("TreeNode", TreeNode))
    result = scope[request["entryPoint"]](*(args[name] for name in request["argOrder"]))
    emit({"kind": "result", "actual": normalize_result(result, request["returnType"])})
except MemoryError:
    emit({"kind": "memory_limit"})
except BaseException:
    emit({"kind": "runtime_error"})


