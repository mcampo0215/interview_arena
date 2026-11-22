from judge.authoring.util import bst_list, level_positions

SLUG = "lowest-shared-ancestor-bst"
ENTRY = "lowest_shared_ancestor"
ARGS = ["root", "p", "q"]
ARG_TYPES = {"root": "tree"}
RETURN = "node_or_int"
COMPARATOR = {"type": "exact"}


def reference(root, p, q):
    node = root
    while node:
        if p < node.val and q < node.val:
            node = node.left
        elif p > node.val and q > node.val:
            node = node.right
        else:
            return node.val
    raise ValueError("values not found")


def _path(nodes, value):
    index = next(i for i, (v, _, _) in enumerate(nodes) if v == value)
    path = []
    while index is not None:
        path.append(nodes[index][0])
        index = nodes[index][2]
    return path[::-1]


def brute(root, p, q):
    nodes = level_positions(root)
    shared = None
    for a, b in zip(_path(nodes, p), _path(nodes, q)):
        if a != b:
            break
        shared = a
    return shared


def _is_bst(nodes):
    children = {}
    for i, (_, _, parent) in enumerate(nodes):
        if parent is not None:
            children.setdefault(parent, []).append(i)
    stack = [(0, float("-inf"), float("inf"))]
    while stack:
        i, low, high = stack.pop()
        value = nodes[i][0]
        if not low < value < high:
            return False
        for child in children.get(i, []):
            if nodes[child][0] < value:
                stack.append((child, low, value))
            else:
                stack.append((child, value, high))
    return True


def validate(root, p, q):
    nodes = level_positions(root)
    values = [v for v, _, _ in nodes]
    assert 2 <= len(values) <= 10**5 and len(set(values)) == len(values)
    assert p != q and p in values and q in values
    assert _is_bst(nodes)


SAMPLES = [
    {"root": [20, 10, 30, 5, 15, 25, 40], "p": 5, "q": 15},
    {"root": [20, 10, 30, 5, 15, 25, 40], "p": 15, "q": 25},
]


def edge_cases():
    sample = [20, 10, 30, 5, 15, 25, 40]
    chain = bst_list(list(range(400, 0, -1)))
    return [
        {"root": sample, "p": 10, "q": 5},
        {"root": sample, "p": 40, "q": 20},
        {"root": sample, "p": 25, "q": 40},
        {"root": [2, 1], "p": 1, "q": 2},
        {"root": [1, None, 2], "p": 2, "q": 1},
        {"root": chain, "p": 1, "q": 2},
        {"root": chain, "p": 1, "q": 400},
        {"root": bst_list([0, -5, 5, -8, -2, 2, 8]), "p": -2, "q": -8},
    ]


def _random_bst_case(rng, n, spread):
    values = rng.sample(range(-spread, spread + 1), n)
    p, q = rng.sample(values, 2)
    return {"root": bst_list(values), "p": p, "q": q}


def random_cases(rng):
    return [_random_bst_case(rng, rng.randint(2, 30), 100) for _ in range(18)]


def large_cases(rng):
    return [_random_bst_case(rng, 10**4, 10**6), _random_bst_case(rng, 10**4, 10**6)]
