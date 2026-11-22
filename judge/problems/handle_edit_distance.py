import string
from functools import lru_cache

SLUG = "handle-edit-distance"
ENTRY = "edit_distance"
ARGS = ["source", "target"]
COMPARATOR = {"type": "exact"}


def reference(source, target):
    previous = list(range(len(target) + 1))
    for i, a in enumerate(source, 1):
        current = [i] + [0] * len(target)
        for j, b in enumerate(target, 1):
            current[j] = previous[j - 1] if a == b else 1 + min(previous[j - 1], previous[j], current[j - 1])
        previous = current
    return previous[-1]


def brute(source, target):
    if len(source) + len(target) > 40:
        return None

    @lru_cache(maxsize=None)
    def go(i, j):
        if i == len(source):
            return len(target) - j
        if j == len(target):
            return len(source) - i
        if source[i] == target[j]:
            return go(i + 1, j + 1)
        return 1 + min(go(i + 1, j), go(i, j + 1), go(i + 1, j + 1))

    return go(0, 0)


def validate(source, target):
    assert len(source) <= 500 and len(target) <= 500
    assert all(c in string.ascii_lowercase for c in source + target)


SAMPLES = [{"source": "stack", "target": "track"}, {"source": "loop", "target": "pool"}]


def edge_cases():
    return [
        {"source": "", "target": ""},
        {"source": "", "target": "abc"},
        {"source": "abc", "target": ""},
        {"source": "arena", "target": "arena"},
        {"source": "a", "target": "b"},
        {"source": "intention", "target": "execution"},
        {"source": "horse", "target": "ros"},
        {"source": "abcdef", "target": "fedcba"},
        {"source": "aaaa", "target": "aa"},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        alphabet = string.ascii_lowercase[: rng.randint(2, 6)]
        cases.append({
            "source": "".join(rng.choice(alphabet) for _ in range(rng.randint(0, 12))),
            "target": "".join(rng.choice(alphabet) for _ in range(rng.randint(0, 12))),
        })
    return cases


def large_cases(rng):
    a = "".join(rng.choice(string.ascii_lowercase) for _ in range(500))
    b = "".join(rng.choice("abcde") for _ in range(500))
    c = "".join(rng.choice("abcde") for _ in range(500))
    return [
        {"source": a, "target": ""},
        {"source": a, "target": "".join(rng.choice(string.ascii_lowercase) for _ in range(500))},
        {"source": b, "target": c},
    ]
