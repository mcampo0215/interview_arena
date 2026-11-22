SLUG = "stair-sprint-ways"
ENTRY = "stair_ways"
ARGS = ["n"]
COMPARATOR = {"type": "exact"}


def reference(n):
    a, b, c = 1, 1, 2  # ways(0), ways(1), ways(2)
    if n < 2:
        return 1
    for _ in range(n - 2):
        a, b, c = b, c, a + b + c
    return c


def brute(n):
    if n > 22:
        return None
    if n < 0:
        return 0
    if n == 0:
        return 1
    return brute(n - 1) + brute(n - 2) + brute(n - 3)


def validate(n):
    assert 1 <= n <= 35


SAMPLES = [{"n": 4}, {"n": 1}]


def edge_cases():
    return [{"n": n} for n in range(2, 36) if n != 4]


def random_cases(rng):
    return []


def large_cases(rng):
    return []
