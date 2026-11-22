"""Helpers for authoring problem suites: display formatting and random structure generators."""

import json

from judge.harness.codec import TreeNode, tree_to_list


def py_display(value):
    """Formats a value the way the site shows sample cases (Python literals, double-quoted strings)."""
    if isinstance(value, bool) or value is None:
        return repr(value)
    if isinstance(value, str):
        return json.dumps(value)
    if isinstance(value, list):
        return "[" + ", ".join(py_display(item) for item in value) + "]"
    return repr(value)


def display_args(args, order):
    return ", ".join(f"{name} = {py_display(args[name])}" for name in order)


def random_tree_list(rng, size, low, high):
    """Random binary tree shape with random values, as a level-order list."""
    root = TreeNode(rng.randint(low, high))
    open_slots = [(root, "left"), (root, "right")]
    for _ in range(size - 1):
        index = rng.randrange(len(open_slots))
        parent, side = open_slots[index]
        open_slots[index] = open_slots[-1]
        open_slots.pop()
        child = TreeNode(rng.randint(low, high))
        setattr(parent, side, child)
        open_slots.append((child, "left"))
        open_slots.append((child, "right"))
    return tree_to_list(root)


def chain_tree_list(values, side):
    root = TreeNode(values[0])
    node = root
    for value in values[1:]:
        child = TreeNode(value)
        setattr(node, side, child)
        node = child
    return tree_to_list(root)


def bst_list(values):
    """Inserts values in the given order into a BST (iteratively) and returns its level-order list."""
    root = None
    for value in values:
        if root is None:
            root = TreeNode(value)
            continue
        node = root
        while True:
            side = "left" if value < node.val else "right"
            child = getattr(node, side)
            if child is None:
                setattr(node, side, TreeNode(value))
                break
            node = child
    return tree_to_list(root)


def level_positions(values):
    """Independent level-order parse: returns (value, depth, parent_position) for each present node."""
    if not values or values[0] is None:
        return []
    nodes = [(values[0], 0, None)]
    queue = [0]
    head = 0
    i = 1
    while head < len(queue) and i < len(values):
        parent = queue[head]
        head += 1
        for _ in range(2):
            if i < len(values) and values[i] is not None:
                nodes.append((values[i], nodes[parent][1] + 1, parent))
                queue.append(len(nodes) - 1)
            i += 1
    return nodes
