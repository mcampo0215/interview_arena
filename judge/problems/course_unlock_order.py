import heapq

SLUG = "course-unlock-order"
ENTRY = "unlock_order"
ARGS = ["n", "prereqs"]
COMPARATOR = {"type": "exact"}


def reference(n, prereqs):
    indegree = [0] * n
    unlocks = [[] for _ in range(n)]
    for a, b in prereqs:
        unlocks[b].append(a)
        indegree[a] += 1
    ready = [i for i in range(n) if indegree[i] == 0]
    heapq.heapify(ready)
    order = []
    while ready:
        module = heapq.heappop(ready)
        order.append(module)
        for nxt in unlocks[module]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:
                heapq.heappush(ready, nxt)
    return order if len(order) == n else []


def brute(n, prereqs):
    needs = {i: {b for a, b in prereqs if a == i} for i in range(n)}
    done, order = set(), []
    while len(order) < n:
        available = [i for i in range(n) if i not in done and needs[i] <= done]
        if not available:
            return []
        order.append(min(available))
        done.add(order[-1])
    return order


def validate(n, prereqs):
    assert 1 <= n <= 2000 and 0 <= len(prereqs) <= 5000
    assert all(len(pair) == 2 and 0 <= pair[0] < n and 0 <= pair[1] < n for pair in prereqs)


SAMPLES = [
    {"n": 5, "prereqs": [[2, 0], [2, 1], [4, 2], [3, 1]]},
    {"n": 2, "prereqs": [[0, 1], [1, 0]]},
]


def edge_cases():
    return [
        {"n": 1, "prereqs": []},
        {"n": 3, "prereqs": []},
        {"n": 3, "prereqs": [[0, 1], [1, 2]]},
        {"n": 2, "prereqs": [[1, 1]]},
        {"n": 4, "prereqs": [[1, 2], [2, 1]]},
        {"n": 2, "prereqs": [[1, 0], [1, 0]]},
        {"n": 4, "prereqs": [[0, 3]]},
        {"n": 6, "prereqs": [[5, 0], [4, 0], [3, 5], [3, 4], [1, 3], [2, 1]]},
        {"n": 3, "prereqs": [[0, 1], [1, 2], [2, 0]]},
    ]


def _dag(rng, n, edges, cycle=False):
    order = list(range(n))
    rng.shuffle(order)
    pairs = []
    for _ in range(edges):
        i, j = sorted(rng.sample(range(n), 2))
        pairs.append([order[j], order[i]])
    if cycle and pairs:
        a, b = pairs[rng.randrange(len(pairs))]
        pairs.append([b, a])
    return {"n": n, "prereqs": pairs}


def random_cases(rng):
    cases = []
    for k in range(18):
        n = rng.randint(2, 12)
        cases.append(_dag(rng, n, rng.randint(0, 2 * n), cycle=(k % 4 == 3)))
    return cases


def large_cases(rng):
    return [
        _dag(rng, 2000, 5000),
        _dag(rng, 2000, 4999, cycle=True),
        {"n": 2000, "prereqs": [[i, i + 1] for i in range(1999)]},
    ]
