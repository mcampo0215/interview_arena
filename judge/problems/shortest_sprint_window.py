SLUG = "shortest-sprint-window"
ENTRY = "shortest_sprint"
ARGS = ["distances", "target"]
COMPARATOR = {"type": "exact"}


def reference(distances, target):
    best = len(distances) + 1
    total = left = 0
    for right, value in enumerate(distances):
        total += value
        while total >= target:
            best = min(best, right - left + 1)
            total -= distances[left]
            left += 1
    return 0 if best > len(distances) else best


def brute(distances, target):
    n = len(distances)
    for length in range(1, n + 1):
        for start in range(n - length + 1):
            if sum(distances[start:start + length]) >= target:
                return length
    return 0


def validate(distances, target):
    assert 1 <= len(distances) <= 10**5
    assert all(1 <= d <= 10**4 for d in distances) and 1 <= target <= 10**9


SAMPLES = [
    {"distances": [1, 4, 2, 2, 5, 1], "target": 7},
    {"distances": [1, 1, 1], "target": 5},
]


def edge_cases():
    return [
        {"distances": [7], "target": 7},
        {"distances": [7], "target": 8},
        {"distances": [1] * 10, "target": 10},
        {"distances": [10, 1, 1], "target": 1},
        {"distances": [1, 1, 1, 1, 10], "target": 11},
        {"distances": [10**4] * 5, "target": 10**9},
        {"distances": [2, 3, 1, 2, 4, 3], "target": 7},
        {"distances": [5, 1, 3, 5, 10, 7, 4, 9, 2, 8], "target": 15},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        distances = [rng.randint(1, 20) for _ in range(rng.randint(1, 25))]
        cases.append({"distances": distances, "target": rng.randint(1, sum(distances) + 10)})
    return cases


def large_cases(rng):
    distances = [rng.randint(1, 100) for _ in range(20000)]
    return [
        {"distances": distances, "target": 30000},
        {"distances": [1] * 19999 + [10**4], "target": 19999 + 10**4},
    ]
