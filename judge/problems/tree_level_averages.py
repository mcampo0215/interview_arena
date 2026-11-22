from collections import deque

from judge.authoring.util import chain_tree_list, level_positions, random_tree_list

SLUG = "tree-level-averages"
ENTRY = "level_averages"
ARGS = ["root"]
ARG_TYPES = {"root": "tree"}
COMPARATOR = {"type": "float_list", "tolerance": 1e-5}

LOW, HIGH = -2**31, 2**31 - 1


def reference(root):
    out, queue = [], deque([root] if root else [])
    while queue:
        level = [queue.popleft() for _ in range(len(queue))]
        out.append(sum(node.val for node in level) / len(level))
        for node in level:
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
    return out


def brute(root):
    sums, counts = {}, {}
    for value, depth, _parent in level_positions(root):
        sums[depth] = sums.get(depth, 0) + value
        counts[depth] = counts.get(depth, 0) + 1
    return [sums[d] / counts[d] for d in range(len(sums))]


def validate(root):
    nodes = level_positions(root)
    assert 1 <= len(nodes) <= 10**4
    assert all(LOW <= value <= HIGH for value, _, _ in nodes)


SAMPLES = [{"root": [6, 2, 10, None, 4, 8, 12]}, {"root": [1]}]


def edge_cases():
    return [
        {"root": [HIGH, HIGH, HIGH]},
        {"root": [LOW, LOW, None, LOW]},
        {"root": [1, 2]},
        {"root": [1, None, 3]},
        {"root": [3, 9, 20, None, None, 15, 7]},
        {"root": [0, -1, 1, -2, 2, -3, 3]},
        {"root": chain_tree_list(list(range(400)), "left")},
        {"root": chain_tree_list(list(range(400, 0, -1)), "right")},
    ]


def random_cases(rng):
    cases = []
    for k in range(18):
        low, high = (LOW, HIGH) if k % 3 == 0 else (-100, 100)
        cases.append({"root": random_tree_list(rng, rng.randint(1, 30), low, high)})
    return cases


def large_cases(rng):
    return [
        {"root": random_tree_list(rng, 10**4, LOW, HIGH)},
        {"root": list(range(1, 10**4 + 1))},
    ]
