from collections import deque

SLUG = "island-patrol-count"
ENTRY = "count_islands"
ARGS = ["grid"]
COMPARATOR = {"type": "exact"}


def reference(grid):
    rows, cols = len(grid), len(grid[0])
    seen = [[False] * cols for _ in range(rows)]
    islands = 0
    for r in range(rows):
        for c in range(cols):
            if grid[r][c] != "1" or seen[r][c]:
                continue
            islands += 1
            seen[r][c] = True
            queue = deque([(r, c)])
            while queue:
                y, x = queue.popleft()
                for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                    if 0 <= ny < rows and 0 <= nx < cols and grid[ny][nx] == "1" and not seen[ny][nx]:
                        seen[ny][nx] = True
                        queue.append((ny, nx))
    return islands


def brute(grid):
    rows, cols = len(grid), len(grid[0])
    parent = {}

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                parent[(r, c)] = (r, c)
    for (r, c) in list(parent):
        for other in ((r + 1, c), (r, c + 1)):
            if other in parent:
                parent[find(other)] = find((r, c))
    return len({find(cell) for cell in parent})


def validate(grid):
    assert 1 <= len(grid) <= 300 and 1 <= len(grid[0]) <= 300
    assert all(len(row) == len(grid[0]) and set(row) <= {"0", "1"} for row in grid)


SAMPLES = [{"grid": ["1100", "0101", "1001", "0010"]}, {"grid": ["00", "00"]}]


def edge_cases():
    checker = ["".join("1" if (r + c) % 2 == 0 else "0" for c in range(5)) for r in range(5)]
    return [
        {"grid": ["1"]},
        {"grid": ["0"]},
        {"grid": checker},
        {"grid": ["111", "111"]},
        {"grid": ["10101"]},
        {"grid": ["1", "0", "1", "1"]},
        {"grid": ["11110", "11010", "11000", "00000"]},
        {"grid": ["111", "101", "111"]},
        {"grid": ["11000", "11000", "00100", "00011"]},
    ]


def random_cases(rng):
    cases = []
    for _ in range(18):
        rows, cols, density = rng.randint(1, 10), rng.randint(1, 10), rng.choice([0.3, 0.5, 0.7])
        cases.append({"grid": ["".join("1" if rng.random() < density else "0" for _ in range(cols)) for _ in range(rows)]})
    return cases


def large_cases(rng):
    spiral = [["0"] * 300 for _ in range(300)]
    for r in range(300):
        for c in range(300):
            if r % 2 == 0 or (r % 4 == 1 and c == 299) or (r % 4 == 3 and c == 0):
                spiral[r][c] = "1"
    return [
        {"grid": ["".join("1" if rng.random() < 0.45 else "0" for _ in range(300)) for _ in range(300)]},
        {"grid": ["1" * 300] * 300},
        {"grid": ["".join(row) for row in spiral]},
    ]
