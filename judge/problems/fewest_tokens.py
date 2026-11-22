from collections import deque

SLUG = "fewest-tokens"
ENTRY = "fewest_tokens"
ARGS = ["tokens", "amount"]
COMPARATOR = {"type": "exact"}


def reference(tokens, amount):
    best = [0] + [amount + 1] * amount
    for x in range(1, amount + 1):
        for t in tokens:
            if t <= x and best[x - t] + 1 < best[x]:
                best[x] = best[x - t] + 1
    return best[amount] if best[amount] <= amount else -1


def brute(tokens, amount):
    distance = {0: 0}
    queue = deque([0])
    while queue:
        x = queue.popleft()
        if x == amount:
            return distance[x]
        for t in tokens:
            y = x + t
            if y <= amount and y not in distance:
                distance[y] = distance[x] + 1
                queue.append(y)
    return -1


def validate(tokens, amount):
    assert 1 <= len(tokens) <= 12 and 0 <= amount <= 10**4
    assert all(1 <= t <= 2**31 - 1 for t in tokens)


SAMPLES = [{"tokens": [1, 4, 6], "amount": 8}, {"tokens": [5], "amount": 3}]


def edge_cases():
    return [
        {"tokens": [1], "amount": 0},
        {"tokens": [2], "amount": 3},
        {"tokens": [2**31 - 1], "amount": 10**4},
        {"tokens": [1], "amount": 10**4},
        {"tokens": [3, 7], "amount": 11},
        {"tokens": [186, 419, 83, 408], "amount": 6249},
        {"tokens": [1, 5, 10, 25], "amount": 63},
        {"tokens": [9, 6, 5, 1], "amount": 11},
        {"tokens": [7, 7, 7], "amount": 21},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        tokens = [rng.randint(1, 30) for _ in range(rng.randint(1, 5))]
        cases.append({"tokens": tokens, "amount": rng.randint(0, 200)})
    return cases


def large_cases(rng):
    return [
        {"tokens": rng.sample(range(50, 2000), 12), "amount": 10**4},
        {"tokens": [9973, 9967, 9949, 9941, 9931, 9929, 9923, 9907, 9901, 9887, 9883, 2], "amount": 9999},
    ]
