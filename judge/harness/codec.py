"""Argument decoding and result normalization shared by suite authoring and the judge harness.

Test cases are stored as JSON. Arguments typed "tree" are level-order lists with None for missing
children; they are rebuilt with the caller's TreeNode class so user code receives its own node type.
"""

from collections import deque
import copy
import math


class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right


def build_tree(values, node_cls=TreeNode):
    if not values or values[0] is None:
        return None
    root = node_cls(values[0])
    queue = deque([root])
    i = 1
    while queue and i < len(values):
        node = queue.popleft()
        if i < len(values) and values[i] is not None:
            node.left = node_cls(values[i])
            queue.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = node_cls(values[i])
            queue.append(node.right)
        i += 1
    return root


def tree_to_list(root):
    if root is None:
        return []
    out, queue = [], deque([root])
    while queue:
        node = queue.popleft()
        if node is None:
            out.append(None)
            continue
        out.append(node.val)
        queue.append(node.left)
        queue.append(node.right)
    while out and out[-1] is None:
        out.pop()
    return out


def decode_args(args, arg_types, node_cls=TreeNode):
    decoded = {}
    for name, value in args.items():
        if arg_types.get(name) == "tree":
            decoded[name] = build_tree(value, node_cls)
        else:
            decoded[name] = copy.deepcopy(value)
    return decoded


class UnsupportedResult(TypeError):
    pass


def to_json_value(value):
    if value is None or isinstance(value, (bool, int, str)):
        return value
    if isinstance(value, float):
        if not math.isfinite(value):
            raise UnsupportedResult("non-finite float")
        return value
    if isinstance(value, (list, tuple)):
        return [to_json_value(item) for item in value]
    raise UnsupportedResult(f"unsupported return type {type(value).__name__}")


def normalize_result(value, return_type):
    if return_type == "node_or_int" and not isinstance(value, (bool, int)) and hasattr(value, "val"):
        value = value.val
    return to_json_value(value)
