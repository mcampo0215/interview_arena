SLUG = "balance-point-index"
ENTRY = "balance_point"
ARGS = ["nums"]
COMPARATOR = {"type": "exact"}


def reference(nums):
    total = sum(nums)
    left = 0
    for i, value in enumerate(nums):
        if left == total - left - value:
            return i
        left += value
    return -1


def brute(nums):
    for i in range(len(nums)):
        if sum(nums[:i]) == sum(nums[i + 1:]):
            return i
    return -1


def validate(nums):
    assert 1 <= len(nums) <= 10**4
    assert all(-1000 <= x <= 1000 for x in nums)


SAMPLES = [{"nums": [3, 1, 5, 2, 2]}, {"nums": [1, 2, 3]}]


def edge_cases():
    return [
        {"nums": [7]},
        {"nums": [0, 0, 0]},
        {"nums": [1, -1, 5]},
        {"nums": [2, -2]},
        {"nums": [2, 0, 0, 2]},
        {"nums": [1, 2, 3, 4, 6]},
        {"nums": [-1, -1, -1, 0, 1, 1]},
        {"nums": [1000, -1000, 1000]},
        {"nums": [5, 5]},
    ]


def random_cases(rng):
    return [{"nums": [rng.randint(-3, 3) for _ in range(rng.randint(1, 20))]} for _ in range(18)]


def large_cases(rng):
    n = 10**4
    nums = [rng.randint(-1000, 1000) for _ in range(n)]
    pivot = n - 300
    diff = sum(nums[:pivot]) - sum(nums[pivot + 1:])
    k = pivot + 1
    while diff != 0 and k < n:
        step = min(diff, 1000 - nums[k]) if diff > 0 else max(diff, -1000 - nums[k])
        nums[k] += step
        diff -= step
        k += 1
    return [
        {"nums": nums},
        {"nums": [rng.choice([-1000, 1000]) for _ in range(n)]},
    ]
