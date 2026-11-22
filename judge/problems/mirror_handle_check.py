import string

SLUG = "mirror-handle-check"
ENTRY = "is_mirror_handle"
ARGS = ["handle"]
COMPARATOR = {"type": "exact"}

PRINTABLE = [chr(c) for c in range(32, 127)]
NOISE = [c for c in PRINTABLE if not c.isalnum()]
ALNUM = string.ascii_letters + string.digits


def reference(handle):
    i, j = 0, len(handle) - 1
    while i < j:
        if not handle[i].isalnum():
            i += 1
        elif not handle[j].isalnum():
            j -= 1
        elif handle[i].lower() != handle[j].lower():
            return False
        else:
            i += 1
            j -= 1
    return True


def brute(handle):
    cleaned = [c.lower() for c in handle if c in ALNUM]
    return cleaned == cleaned[::-1]


def validate(handle):
    assert 1 <= len(handle) <= 2 * 10**5
    assert all(32 <= ord(c) <= 126 for c in handle)


SAMPLES = [{"handle": "Race_Car!"}, {"handle": "arena-42"}]


def edge_cases():
    return [
        {"handle": "a"},
        {"handle": "!"},
        {"handle": "   "},
        {"handle": "ab"},
        {"handle": "0P"},
        {"handle": "Aa"},
        {"handle": "No 'x' in Nixon"},
        {"handle": "12:21"},
        {"handle": "1a2"},
        {"handle": "_a_b_A_"},
        {"handle": "Was it a car or a cat I saw?"},
    ]


def _noisy(rng, core, noise_rate):
    out = []
    for c in core:
        while rng.random() < noise_rate:
            out.append(rng.choice(NOISE))
        out.append(c.upper() if rng.random() < 0.5 else c.lower())
    return "".join(out)


def _palindrome(rng, n):
    half = [rng.choice(ALNUM) for _ in range(n // 2)]
    middle = [rng.choice(ALNUM)] if n % 2 else []
    return "".join(half + middle + half[::-1])


def random_cases(rng):
    cases = []
    for k in range(18):
        core = _palindrome(rng, rng.randint(1, 16))
        if k % 2 and len(core) > 1:
            pos = rng.randrange(len(core))
            replacement = rng.choice([c for c in ALNUM if c.lower() != core[pos].lower()])
            core = core[:pos] + replacement + core[pos + 1:]
        cases.append({"handle": _noisy(rng, core, 0.3)})
    return cases


def large_cases(rng):
    core = _palindrome(rng, 80000)
    mid = len(core) // 2
    broken = core[:mid] + ("x" if core[mid].lower() != "x" else "y") + core[mid + 1:]
    return [
        {"handle": _noisy(rng, core, 0.2)[: 2 * 10**5]},
        {"handle": _noisy(rng, broken, 0.2)[: 2 * 10**5]},
    ]
