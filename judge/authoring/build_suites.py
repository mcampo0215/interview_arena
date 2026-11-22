"""Builds judge/suites/<slug>.json from the problem modules in judge/problems.

Usage (from the repository root):
    python -m judge.authoring.build_suites          # regenerate and validate every suite
    python -m judge.authoring.build_suites --check  # fail if committed suites differ from a fresh build

For every case: the stated constraints are validated, the expected output comes from the efficient
reference solution run through the same codec the judge uses, and the result is cross-checked against an
independent brute-force solution (which may decline oversized cases by returning None). Sample cases are
also checked against the display strings shown on the site (verified again by the database seed).
"""

import argparse
import copy
import hashlib
import importlib
import json
import pkgutil
import random
import sys
import time
from pathlib import Path

import judge.problems
from judge.authoring.util import display_args, py_display
from judge.harness.codec import decode_args, normalize_result
from judge.harness.compare import compare, same_json

SCHEMA_VERSION = 1
SUITES_DIR = Path(__file__).resolve().parents[1] / "suites"
DEFAULT_TIME_LIMIT_MS = 2000
DEFAULT_MEMORY_LIMIT_MB = 256


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def run_reference(module, args):
    decoded = decode_args(args, getattr(module, "ARG_TYPES", {}))
    started = time.perf_counter()
    result = module.reference(**decoded)
    elapsed_ms = (time.perf_counter() - started) * 1000
    return normalize_result(result, getattr(module, "RETURN", "json")), elapsed_ms


def build_case(module, args, check_brute, stats):
    module.validate(**copy.deepcopy(args))
    expected, elapsed_ms = run_reference(module, args)
    stats["max_ms"] = max(stats["max_ms"], elapsed_ms)
    if check_brute:
        brute = module.brute(**copy.deepcopy(args))
        if brute is not None:
            stats["brute_checked"] += 1
            if not compare(module.COMPARATOR, expected, normalize_result(brute, "json"), args):
                raise AssertionError(f"{module.SLUG}: reference and brute disagree on {canonical(args)[:200]}")
    if not compare(module.COMPARATOR, expected, expected, args):
        raise AssertionError(f"{module.SLUG}: expected output fails its own comparator")
    return {"args": args, "expected": expected}


def build_suite(module):
    rng = random.Random(f"interviewarena:{module.SLUG}:v1")
    stats = {"max_ms": 0.0, "brute_checked": 0}
    samples = []
    for args in module.SAMPLES:
        case = build_case(module, args, True, stats)
        case["displayInput"] = display_args(args, module.ARGS)
        case["displayExpected"] = py_display(case["expected"])
        samples.append(case)

    seen = {canonical(case["args"]) for case in samples}
    hidden = []
    batches = [(module.edge_cases(), True), (module.random_cases(rng), True), (module.large_cases(rng), False)]
    for cases, check_brute in batches:
        for args in cases:
            assert list(args) == module.ARGS, f"{module.SLUG}: argument order must be {module.ARGS}"
            key = canonical(args)
            if key in seen:
                continue
            seen.add(key)
            hidden.append(build_case(module, args, check_brute, stats))

    suite = {
        "schema": SCHEMA_VERSION,
        "slug": module.SLUG,
        "entryPoint": module.ENTRY,
        "argOrder": module.ARGS,
        "argTypes": getattr(module, "ARG_TYPES", {}),
        "returnType": getattr(module, "RETURN", "json"),
        "comparator": module.COMPARATOR,
        "timeLimitMs": getattr(module, "TIME_LIMIT_MS", DEFAULT_TIME_LIMIT_MS),
        "memoryLimitMb": getattr(module, "MEMORY_LIMIT_MB", DEFAULT_MEMORY_LIMIT_MB),
        "samples": samples,
        "hidden": hidden,
    }
    suite["suiteHash"] = hashlib.sha256(canonical(suite).encode()).hexdigest()
    return suite, stats


def render(suite):
    head = {k: v for k, v in suite.items() if k not in ("samples", "hidden")}
    lines = ["{"]
    for key, value in head.items():
        lines.append(f"  {json.dumps(key)}: {json.dumps(value, separators=(',', ':'))},")
    for key in ("samples", "hidden"):
        rows = [f"    {json.dumps(case, separators=(',', ':'))}" for case in suite[key]]
        lines.append(f"  {json.dumps(key)}: [\n" + ",\n".join(rows) + "\n  ]" + ("," if key == "samples" else ""))
    lines.append("}")
    return "\n".join(lines) + "\n"


def load_modules():
    modules = []
    for info in sorted(pkgutil.iter_modules(judge.problems.__path__), key=lambda m: m.name):
        modules.append(importlib.import_module(f"judge.problems.{info.name}"))
    return modules


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="verify committed suites match a fresh build")
    options = parser.parse_args()

    SUITES_DIR.mkdir(exist_ok=True)
    drift = []
    modules = load_modules()
    expected_files = set()
    for module in modules:
        suite, stats = build_suite(module)
        path = SUITES_DIR / f"{module.SLUG}.json"
        expected_files.add(path.name)
        text = render(suite)
        limit = suite["timeLimitMs"]
        warn = "  SLOW" if stats["max_ms"] * 5 > limit else ""
        print(
            f"{module.SLUG:28} samples={len(suite['samples'])} hidden={len(suite['hidden']):3} "
            f"brute-checked={stats['brute_checked']:3} reference-max={stats['max_ms']:7.1f}ms{warn}"
        )
        if options.check:
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                drift.append(path.name)
        else:
            path.write_text(text, encoding="utf-8", newline="\n")

    stale = sorted(p.name for p in SUITES_DIR.glob("*.json") if p.name not in expected_files)
    if stale:
        print(f"stale suite files: {', '.join(stale)}", file=sys.stderr)
        return 1
    if drift:
        print(f"suites out of date (run without --check): {', '.join(drift)}", file=sys.stderr)
        return 1
    print(f"{len(modules)} suites {'verified' if options.check else 'written'}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
