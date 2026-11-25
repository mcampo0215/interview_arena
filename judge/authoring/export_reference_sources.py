"""Trusted authored reference source export for actual sandbox calibration.
Exports no samples, expected values, hidden suites, or reference imports into the runtime.
"""
import ast
import importlib
import json
from pathlib import Path
sources = {}
for path in sorted(Path("judge/problems").glob("*.py")):
    if path.name == "__init__.py":
        continue
    module = importlib.import_module("judge.problems." + path.stem)
    tree = ast.parse(path.read_text())
    body = []
    for node in tree.body:
        if isinstance(node, ast.Import):
            body.append(node)
        elif isinstance(node, ast.ImportFrom) and not (node.module or "").startswith("judge"):
            body.append(node)
        elif isinstance(node, ast.Assign) and not any(isinstance(t, ast.Name) and t.id == "SAMPLES" for t in node.targets):
            body.append(node)
        elif isinstance(node, ast.FunctionDef) and node.name not in ("brute", "validate", "edge_cases", "random_cases", "large_cases"):
            body.append(node)
    code = ast.unparse(ast.Module(body=body, type_ignores=[]))
    sources[module.SLUG] = code + "\n" + module.ENTRY + " = reference\n"
print(json.dumps(sources))
