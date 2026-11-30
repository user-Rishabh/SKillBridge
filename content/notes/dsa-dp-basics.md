---
topic_id: dsa-dp-basics
skill: Data Structures & Algorithms
title: Recursion, Memoization & 1D/2D DP
reference_links:
  - https://docs.python.org/3/library/functools.html#functools.lru_cache
  - https://docs.python.org/3/tutorial/controlflow.html#defining-functions
---

## Overview

Dynamic Programming (DP) is simply **recursion plus caching** (or filling a table bottom-up) when a problem has two properties: **optimal substructure** (the best answer builds on best answers to smaller subproblems) and **overlapping subproblems** (the same subproblem is solved repeatedly). In fresher interviews, 1D DP (Climbing Stairs, House Robber, Coin Change) and 2D DP (Grid Paths, Knapsack, Longest Common Subsequence) are the most common DP patterns.

## Key concepts

- **Top-Down DP (Memoization)**: Write the natural recursive solution with a clear base case and recurrence, then store `(state) -> answer` in a `dict` or `@lru_cache` so each state is computed once.
- **Bottom-Up DP (Tabulation)**: Create a `dp` array/table, initialize base cases (`dp[0]`), and fill entries in dependency order using loops. Often allows **space optimization** from `O(n)` to `O(1)` (or `O(n*m)` to `O(m)`).
- **Defining a DP State**: Ask two questions: *(1) What variables uniquely identify a subproblem?* and *(2) What transition connects smaller states to the current state?*

| Pattern | State Meaning | Typical Time / Space |
| --- | --- | --- |
| Climbing Stairs / Fibonacci | `dp[i]` = ways to reach step `i` | `O(n)` / `O(1)` |
| House Robber | `dp[i]` = max sum from `0..i` without adjacent | `O(n)` / `O(1)` |
| 0/1 Knapsack | `dp[i][w]` = max value using first `i` items, cap `w` | `O(n*W)` / `O(W)` |
| LCS / Edit Distance | `dp[i][j]` = answer for prefixes `s1[:i]`, `s2[:j]` | `O(n*m)` / `O(m)` |

## Examples

### 1. House Robber (1D DP with `O(1)` space optimization)

You cannot rob two adjacent houses. At each house `val`, choose between skipping it (`prev1`) or robbing it (`prev2 + val`).

```python
def max_non_adjacent_sum(nums):
    prev2, prev1 = 0, 0
    for val in nums:
        curr = max(prev1, prev2 + val)
        prev2, prev1 = prev1, curr
    return prev1

print("Max loot:", max_non_adjacent_sum([2, 7, 9, 3, 1]))
# Expected output: Max loot: 12
```

### 2. Unique paths in an `m x n` grid (2D DP)

Moving only right or down from `(0, 0)` to `(m-1, n-1)`:

```python
def unique_paths(m, n):
    dp = [[1] * n for _ in range(m)]
    for r in range(1, m):
        for c in range(1, n):
            dp[r][c] = dp[r - 1][c] + dp[r][c - 1]
    return dp[m - 1][n - 1]

print("Paths in 3x4 grid:", unique_paths(3, 4))
# Expected output: Paths in 3x4 grid: 10
```

## Common mistakes

- **Using shallow list copies `[[0] * n] * m` in Python**: Every row points to the same list in memory, so updating `dp[0][1]` mutates every row! Always use `[[0] * n for _ in range(m)]`.
- **Iterating capacity forward in 0/1 Knapsack with 1D space**: In 1D 0/1 Knapsack, you must loop capacity `w` **backward** (`W` down to `wt[i]`) so an item is not reused multiple times in the same row.
- **Missing base cases**: Forgetting `dp[0] = 1` in counting problems or initializing with `0` instead of `float("inf")` in minimization problems (like Coin Change).
- **Skipping the recursive relation**: Jumping straight to loops before writing down the recurrence often leads to off-by-one table indices.

## Interview questions

1. **What two properties indicate that a problem can be solved with Dynamic Programming?**  
   Overlapping subproblems (the same subproblems are recomputed multiple times) and optimal substructure (an optimal solution can be constructed from optimal solutions of its subproblems).

2. **How do memoization and tabulation differ?**  
   Memoization is top-down recursion with caching, computing only reachable states on demand. Tabulation is bottom-up iteration over a table, avoiding recursion stack overhead and enabling space optimization.

3. **How is 0/1 Knapsack different from Unbounded Knapsack?**  
   In 0/1 Knapsack each item can be taken at most once (1D loop runs capacity backward), whereas in Unbounded Knapsack an item can be taken any number of times (1D loop runs capacity forward).

4. **Why does `[[0] * n] * m` cause bugs in Python 2D DP tables?**  
   It duplicates references to the same inner list object `m` times instead of creating `m` independent rows.

5. **How do you reduce 1D DP space from `O(n)` to `O(1)`?**  
   When `dp[i]` only depends on a fixed number of previous states (such as `dp[i-1]` and `dp[i-2]`), replace the array with two scalar variables.

## References

- [Python Standard Library — functools.lru_cache](https://docs.python.org/3/library/functools.html#functools.lru_cache)
- [Python Tutorial — Defining Functions](https://docs.python.org/3/tutorial/controlflow.html#defining-functions)
