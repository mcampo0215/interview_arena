SLUG = "rotated-checkpoint-search"
ENTRY = "find_checkpoint"
ARGS = ["checkpoints", "target"]
COMPARATOR = {"type": "exact"}


def reference(checkpoints, target):
    lo, hi = 0, len(checkpoints) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if checkpoints[mid] == target:
            return mid
        if checkpoints[lo] <= checkpoints[mid]:
            if checkpoints[lo] <= target < checkpoints[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:
            if checkpoints[mid] < target <= checkpoints[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1


def brute(checkpoints, target):
    return checkpoints.index(target) if target in checkpoints else -1


def validate(checkpoints, target):
    n = len(checkpoints)
    assert 1 <= n <= 5000 and len(set(checkpoints)) == n
    assert all(-10**4 <= x <= 10**4 for x in checkpoints) and -10**4 <= target <= 10**4
    drops = sum(1 for i in range(n - 1) if checkpoints[i] > checkpoints[i + 1])
    assert drops == 0 or (drops == 1 and checkpoints[-1] < checkpoints[0]), "must be a rotated sorted list"


SAMPLES = [
    {"checkpoints": [40, 55, 70, 5, 12, 31], "target": 12},
    {"checkpoints": [40, 55, 70, 5, 12, 31], "target": 60},
]


def _rotated(rng, n, low=-10**4, high=10**4):
    values = sorted(rng.sample(range(low, high + 1), n))
    pivot = rng.randrange(n)
    return values[pivot:] + values[:pivot]


def edge_cases():
    return [
        {"checkpoints": [7], "target": 7},
        {"checkpoints": [7], "target": 3},
        {"checkpoints": [1, 2, 3, 4, 5], "target": 4},
        {"checkpoints": [2, 3, 4, 5, 1], "target": 1},
        {"checkpoints": [5, 1, 2, 3, 4], "target": 5},
        {"checkpoints": [4, 5, 6, 7, 0, 1, 2], "target": 0},
        {"checkpoints": [4, 5, 6, 7, 0, 1, 2], "target": 3},
        {"checkpoints": [3, 1], "target": 1},
        {"checkpoints": [-10**4, 10**4], "target": 10**4},
    ]


def random_cases(rng):
    cases = []
    for k in range(18):
        values = _rotated(rng, rng.randint(1, 30), -60, 60)
        target = rng.choice(values) if k % 3 else rng.randint(-60, 60)
        cases.append({"checkpoints": values, "target": target})
    return cases


def large_cases(rng):
    values = _rotated(rng, 5000)
    absent = next(x for x in range(-10**4, 10**4 + 1) if x not in set(values))
    return [
        {"checkpoints": values, "target": values[rng.randrange(5000)]},
        {"checkpoints": values, "target": absent},
    ]
