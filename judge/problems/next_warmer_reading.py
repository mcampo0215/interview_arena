SLUG = "next-warmer-reading"
ENTRY = "days_until_warmer"
ARGS = ["temps"]
COMPARATOR = {"type": "exact"}


def reference(temps):
    wait = [0] * len(temps)
    stack = []
    for i, t in enumerate(temps):
        while stack and temps[stack[-1]] < t:
            j = stack.pop()
            wait[j] = i - j
        stack.append(i)
    return wait


def brute(temps):
    out = []
    for i, t in enumerate(temps):
        days = 0
        for j in range(i + 1, len(temps)):
            if temps[j] > t:
                days = j - i
                break
        out.append(days)
    return out


def validate(temps):
    assert 1 <= len(temps) <= 10**5
    assert all(-50 <= t <= 60 for t in temps)


SAMPLES = [{"temps": [30, 32, 31, 29, 35]}, {"temps": [50, 40, 30]}]


def edge_cases():
    return [
        {"temps": [10]},
        {"temps": [5, 5, 5]},
        {"temps": [1, 2, 3]},
        {"temps": [30, 30, 31]},
        {"temps": [-50, 60]},
        {"temps": [60, -50, 60]},
        {"temps": [3, 1, 2, 1, 3, 4]},
    ]


def random_cases(rng):
    return [{"temps": [rng.randint(-5, 5) for _ in range(rng.randint(1, 30))]} for _ in range(18)]


def large_cases(rng):
    n = 20000
    return [
        {"temps": [rng.randint(-50, 60) for _ in range(n)]},
        {"temps": [59] * (n - 1) + [60]},
    ]
