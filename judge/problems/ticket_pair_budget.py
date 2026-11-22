from collections import Counter

SLUG = "ticket-pair-budget"
ENTRY = "ticket_pair"
ARGS = ["prices", "budget"]
COMPARATOR = {"type": "ticket_pair"}


def reference(prices, budget):
    first_index = {}
    for j, price in enumerate(prices):
        partner = budget - price
        if partner in first_index:
            return [first_index[partner], j]
        first_index.setdefault(price, j)
    raise ValueError("no pair")


def brute(prices, budget):
    for i in range(len(prices)):
        for j in range(i + 1, len(prices)):
            if prices[i] + prices[j] == budget:
                return [i, j]
    raise ValueError("no pair")


def pair_count(prices, budget):
    counts = Counter(prices)
    total = 0
    for value, count in counts.items():
        other = budget - value
        if value < other:
            total += count * counts.get(other, 0)
        elif value == other:
            total += count * (count - 1) // 2
    return total


def validate(prices, budget):
    assert 2 <= len(prices) <= 10**5
    assert all(1 <= p <= 10**9 for p in prices)
    assert pair_count(prices, budget) == 1, "exactly one pair must sum to budget"


SAMPLES = [
    {"prices": [12, 7, 3, 9], "budget": 16},
    {"prices": [5, 5, 1], "budget": 10},
]


def edge_cases():
    return [
        {"prices": [1, 1], "budget": 2},
        {"prices": [1, 2], "budget": 3},
        {"prices": [10**9, 10**9], "budget": 2 * 10**9},
        {"prices": [6, 1, 6], "budget": 12},
        {"prices": [3, 8, 20, 1, 30, 2], "budget": 32},
        {"prices": [50, 1, 2, 3, 4, 49], "budget": 99},
        {"prices": [4, 9, 2], "budget": 6},
        {"prices": [2, 3, 3, 7], "budget": 6},
    ]


def _unique_case(rng, n, low, high, tail=False):
    while True:
        prices = [rng.randint(low, high) for _ in range(n)]
        if tail:
            i, j = n - 2, n - 1
        else:
            i, j = sorted(rng.sample(range(n), 2))
        budget = prices[i] + prices[j]
        if pair_count(prices, budget) == 1:
            return {"prices": prices, "budget": budget}


def random_cases(rng):
    return [_unique_case(rng, rng.randint(2, 30), 1, rng.choice([20, 100, 10**9])) for _ in range(16)]


def large_cases(rng):
    return [
        _unique_case(rng, 20000, 1, 10**9, tail=True),
        _unique_case(rng, 20000, 1, 10**9),
    ]
