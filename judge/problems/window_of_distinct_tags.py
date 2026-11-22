import string

SLUG = "window-of-distinct-tags"
ENTRY = "longest_tag_window"
ARGS = ["tags", "k"]
COMPARATOR = {"type": "exact"}


def reference(tags, k):
    counts = {}
    best = left = 0
    for right, tag in enumerate(tags):
        counts[tag] = counts.get(tag, 0) + 1
        while len(counts) > k:
            counts[tags[left]] -= 1
            if counts[tags[left]] == 0:
                del counts[tags[left]]
            left += 1
        best = max(best, right - left + 1)
    return best


def brute(tags, k):
    best = 0
    for i in range(len(tags)):
        seen = set()
        for j in range(i, len(tags)):
            seen.add(tags[j])
            if len(seen) > k:
                break
            best = max(best, j - i + 1)
    return best


def validate(tags, k):
    assert 1 <= len(tags) <= 10**5 and 1 <= k <= 26
    assert all(c in string.ascii_lowercase for c in tags)


SAMPLES = [{"tags": "abaccc", "k": 2}, {"tags": "zzz", "k": 1}]


def edge_cases():
    return [
        {"tags": "a", "k": 1},
        {"tags": "ab", "k": 1},
        {"tags": "abc", "k": 26},
        {"tags": "abcabc", "k": 2},
        {"tags": "aabbcc", "k": 1},
        {"tags": "eceba", "k": 2},
        {"tags": "aaabbbccc", "k": 2},
        {"tags": string.ascii_lowercase, "k": 25},
        {"tags": "abababababz", "k": 2},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        alphabet = string.ascii_lowercase[: rng.randint(1, 6)]
        tags = "".join(rng.choice(alphabet) for _ in range(rng.randint(1, 25)))
        cases.append({"tags": tags, "k": rng.randint(1, 5)})
    return cases


def large_cases(rng):
    runs = []
    while sum(len(r) for r in runs) < 50000:
        runs.append(rng.choice("abcdef") * rng.randint(1, 40))
    return [
        {"tags": "".join(runs)[:50000], "k": 3},
        {"tags": "".join(rng.choice(string.ascii_lowercase) for _ in range(50000)), "k": 20},
    ]
