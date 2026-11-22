SLUG = "closest-pair-sum"
ENTRY = "closest_pair_sum"
ARGS = ["nums", "target"]
COMPARATOR = {"type": "exact"}


def reference(nums, target):
    i, j = 0, len(nums) - 1
    best = nums[i] + nums[j]
    while i < j:
        s = nums[i] + nums[j]
        if abs(s - target) < abs(best - target) or (abs(s - target) == abs(best - target) and s < best):
            best = s
        if s == target:
            return s
        if s < target:
            i += 1
        else:
            j -= 1
    return best


def brute(nums, target):
    sums = [nums[i] + nums[j] for i in range(len(nums)) for j in range(i + 1, len(nums))]
    return min(sums, key=lambda s: (abs(s - target), s))


def validate(nums, target):
    assert 2 <= len(nums) <= 10**5
    assert nums == sorted(nums)
    assert all(-10**6 <= x <= 10**6 for x in nums) and -10**6 <= target <= 10**6


SAMPLES = [
    {"nums": [1, 4, 6, 9, 12], "target": 14},
    {"nums": [2, 3, 8], "target": 11},
]


def edge_cases():
    return [
        {"nums": [1, 2], "target": 100},
        {"nums": [-5, -3], "target": 0},
        {"nums": [0, 2, 4], "target": 3},
        {"nums": [5, 5, 5], "target": 10},
        {"nums": [-10**6, 10**6], "target": 0},
        {"nums": [-10**6, -10**6, 10**6, 10**6], "target": -10**6},
        {"nums": [1, 1, 3, 3], "target": 3},
        {"nums": [-7, -3, 2, 9, 14], "target": -20},
        {"nums": [-7, -3, 2, 9, 14], "target": 10**6},
        {"nums": [1, 2, 3, 4], "target": 6},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        bound = rng.choice([10, 50, 10**6])
        nums = sorted(rng.randint(-bound, bound) for _ in range(rng.randint(2, 30)))
        cases.append({"nums": nums, "target": rng.randint(-2 * bound, 2 * bound) if bound < 10**6 else rng.randint(-10**6, 10**6)})
    return cases


def large_cases(rng):
    a = sorted(rng.randint(-10**6, 10**6) for _ in range(20000))
    b = sorted(rng.randrange(-10**6, 10**6, 2) for _ in range(20000))
    return [
        {"nums": a, "target": rng.randint(-10**6, 10**6)},
        {"nums": b, "target": 1},
    ]
