"""Output comparators. Inputs are normalized JSON values (see codec.normalize_result).

exact       Strict structural equality. bool, int, float, str and None are distinct types, so 1 != True and 2 != 2.0.
float_list  Same-length list of numbers, each within tol * max(1, |expected|).
ticket_pair Any [i, j] with 0 <= i < j < len(prices) and prices[i] + prices[j] == budget.
"""


def _kind(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "bool"
    if isinstance(value, int):
        return "int"
    if isinstance(value, float):
        return "float"
    if isinstance(value, str):
        return "str"
    if isinstance(value, list):
        return "list"
    return "other"


def same_json(expected, actual):
    kind = _kind(expected)
    if kind != _kind(actual) or kind == "other":
        return False
    if kind == "list":
        return len(expected) == len(actual) and all(same_json(e, a) for e, a in zip(expected, actual))
    return expected == actual


def _is_number(value):
    return _kind(value) in ("int", "float")


def compare(config, expected, actual, args):
    kind = config["type"]
    if kind == "exact":
        return same_json(expected, actual)
    if kind == "float_list":
        tol = config.get("tolerance", 1e-5)
        if _kind(actual) != "list" or len(actual) != len(expected):
            return False
        return all(_is_number(a) and abs(a - e) <= tol * max(1.0, abs(e)) for e, a in zip(expected, actual))
    if kind == "ticket_pair":
        prices, budget = args["prices"], args["budget"]
        if _kind(actual) != "list" or len(actual) != 2 or not all(_kind(x) == "int" for x in actual):
            return False
        i, j = actual
        return 0 <= i < j < len(prices) and prices[i] + prices[j] == budget
    raise ValueError(f"unknown comparator {kind}")
