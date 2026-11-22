from collections import deque

SLUG = "max-reading-each-window"
ENTRY = "window_maxima"
ARGS = ["readings", "k"]
COMPARATOR = {"type": "exact"}


def reference(readings, k):
    window, out = deque(), []
    for i, value in enumerate(readings):
        while window and readings[window[-1]] <= value:
            window.pop()
        window.append(i)
        if window[0] <= i - k:
            window.popleft()
        if i >= k - 1:
            out.append(readings[window[0]])
    return out


def brute(readings, k):
    return [max(readings[i:i + k]) for i in range(len(readings) - k + 1)]


def validate(readings, k):
    assert 1 <= k <= len(readings) <= 10**5
    assert all(-10**4 <= r <= 10**4 for r in readings)


SAMPLES = [
    {"readings": [4, 2, 12, 3, 8, 1], "k": 3},
    {"readings": [5], "k": 1},
]


def edge_cases():
    return [
        {"readings": [3, -1, 4, -1, 5], "k": 1},
        {"readings": [3, -1, 4, -1, 5], "k": 5},
        {"readings": [9, 8, 7, 6, 5, 4], "k": 2},
        {"readings": [1, 2, 3, 4, 5, 6], "k": 3},
        {"readings": [7, 7, 7, 7], "k": 2},
        {"readings": [-10**4, -5, -10**4, -3], "k": 2},
        {"readings": [1, 3, 1, 2, 0, 5], "k": 3},
        {"readings": [10**4, -10**4], "k": 2},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        readings = [rng.randint(-20, 20) for _ in range(rng.randint(1, 30))]
        cases.append({"readings": readings, "k": rng.randint(1, len(readings))})
    return cases


def large_cases(rng):
    n = 20000
    return [
        {"readings": [rng.randint(-10**4, 10**4) for _ in range(n)], "k": 5000},
        {"readings": [10**4 - (i % 20000) for i in range(n)], "k": 4000},
    ]
