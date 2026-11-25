"""Trusted comparator, executed as ia-judge, never imports user source."""
import json
import resource
import sys
resource.setrlimit(resource.RLIMIT_AS, (128 * 1024 * 1024, 128 * 1024 * 1024))
resource.setrlimit(resource.RLIMIT_CPU, (1, 1))
from comparator import compare
payload = sys.stdin.buffer.read(4 * 1024 * 1024 + 1)
if len(payload) > 4 * 1024 * 1024:
    raise SystemExit(1)
request = json.loads(payload)
try:
    actual = json.loads(request["actualJson"])
    passed = compare(request["comparator"], request["expected"], actual, request["args"])
    print("true" if passed else "false")
except (ValueError, TypeError, RecursionError, OverflowError, KeyError):
    print("false")
