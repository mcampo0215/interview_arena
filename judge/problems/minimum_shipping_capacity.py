SLUG = "minimum-shipping-capacity"
ENTRY = "min_capacity"
ARGS = ["weights", "days"]
COMPARATOR = {"type": "exact"}


def _days_needed(weights, capacity):
    days, load = 1, 0
    for w in weights:
        if load + w > capacity:
            days += 1
            load = 0
        load += w
    return days


def reference(weights, days):
    lo, hi = max(weights), sum(weights)
    while lo < hi:
        mid = (lo + hi) // 2
        if _days_needed(weights, mid) <= days:
            hi = mid
        else:
            lo = mid + 1
    return lo


def brute(weights, days):
    capacity = max(weights)
    while True:
        used, load = 1, 0
        for w in weights:
            if load + w > capacity:
                used += 1
                load = 0
            load += w
        if used <= days:
            return capacity
        capacity += 1


def validate(weights, days):
    assert 1 <= days <= len(weights) <= 5 * 10**4
    assert all(1 <= w <= 500 for w in weights)


SAMPLES = [
    {"weights": [4, 1, 3, 2, 5, 1], "days": 3},
    {"weights": [7, 2, 5], "days": 1},
]


def edge_cases():
    return [
        {"weights": [5], "days": 1},
        {"weights": [3, 9, 2, 7], "days": 4},
        {"weights": [1] * 10, "days": 5},
        {"weights": [10, 1, 1, 1, 1], "days": 2},
        {"weights": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "days": 5},
        {"weights": [500] * 6, "days": 4},
        {"weights": [1, 2, 3, 1, 1], "days": 4},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        weights = [rng.randint(1, 30) for _ in range(rng.randint(1, 20))]
        cases.append({"weights": weights, "days": rng.randint(1, len(weights))})
    return cases


def large_cases(rng):
    weights = [rng.randint(1, 500) for _ in range(20000)]
    return [
        {"weights": weights, "days": 37},
        {"weights": weights, "days": 19000},
    ]
