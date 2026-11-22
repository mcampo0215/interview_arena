SLUG = "balanced-bracket-runs"
ENTRY = "is_balanced"
ARGS = ["s"]
COMPARATOR = {"type": "exact"}

PAIRS = {")": "(", "]": "[", "}": "{"}


def reference(s):
    stack = []
    for c in s:
        if c in PAIRS:
            if not stack or stack.pop() != PAIRS[c]:
                return False
        else:
            stack.append(c)
    return not stack


def brute(s):
    previous = None
    while previous != s:
        previous = s
        s = s.replace("()", "").replace("[]", "").replace("{}", "")
    return s == ""


def validate(s):
    assert 1 <= len(s) <= 10**4
    assert all(c in "()[]{}" for c in s)


SAMPLES = [{"s": "{[()]}()"}, {"s": "[(])"}]


def edge_cases():
    return [
        {"s": "("},
        {"s": ")"},
        {"s": "()"},
        {"s": "([)]"},
        {"s": "((()))"},
        {"s": "{[]}"},
        {"s": "]"},
        {"s": "((("},
        {"s": "())("},
        {"s": "}{"},
        {"s": "()[]{}"},
        {"s": "(]"},
    ]


def _balanced(rng, pairs):
    out, stack = [], []
    opens = "([{"
    while pairs or stack:
        if pairs and (not stack or rng.random() < 0.55):
            c = rng.choice(opens)
            out.append(c)
            stack.append(c)
            pairs -= 1
        else:
            out.append({"(": ")", "[": "]", "{": "}"}[stack.pop()])
    return "".join(out)


def random_cases(rng):
    cases = []
    for k in range(18):
        s = _balanced(rng, rng.randint(1, 12))
        if k % 2:
            pos = rng.randrange(len(s))
            s = s[:pos] + rng.choice([c for c in "()[]{}" if c != s[pos]]) + s[pos + 1:]
        cases.append({"s": s})
    return cases


def large_cases(rng):
    nested = "(" * 2500 + "[" * 2500 + "]" * 2500 + ")" * 2500
    mixed = _balanced(rng, 5000)
    return [
        {"s": nested},
        {"s": mixed},
        {"s": mixed[:-1] + ("]" if mixed[-1] != "]" else ")")},
    ]
