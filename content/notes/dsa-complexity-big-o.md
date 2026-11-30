---
topic_id: dsa-complexity-big-o
skill: Data Structures & Algorithms
title: Time & Space Complexity (Big-O)
reference_links:
  - https://docs.python.org/3/library/timeit.html
  - https://docs.python.org/3/faq/design.html
---

## Overview

In campus placement interviews, writing code that works on small samples is only half the job. Interviewers always ask: **"What is the time and space complexity of your solution?"** Big-O notation gives you a hardware-independent way to describe how your algorithm scales as input size `n` grows from `10` to `10^6`. Understanding complexity helps you spot brute-force bottlenecks early and pick the right data structure before writing a single line of code.

## Key concepts

- **Big-O (`O`)**: Describes the **upper bound** (worst-case growth rate) of time or memory as input size `n` becomes large. Constants and lower-order terms are dropped (`3n^2 + 5n + 20` simplifies to `O(n^2)`).
- **Time vs. Auxiliary Space**: Time complexity counts basic operations relative to `n`. **Auxiliary space** counts extra memory allocated by your algorithm (arrays, hash maps, recursion call stack), excluding the input itself.
- **Amortized Complexity**: An operation that is occasionally expensive (like resizing a dynamic array) can still average out to `O(1)` per operation over a long sequence of calls.
- **Recursion Stack Space**: A recursive function with depth `d` uses `O(d)` stack frames even if it creates no arrays or maps.

| Complexity | Typical Pattern | Safe `n` in 1 Second (approx.) |
| --- | --- | --- |
| `O(1)` | Array index lookup, hash map get | Any `n` |
| `O(log n)` | Binary search, balanced tree lookup | `n <= 10^18` |
| `O(n)` | Single loop, two pointers, linear scan | `n <= 10^7` |
| `O(n log n)` | Merge sort, Timsort, heap sort | `n <= 10^5` |
| `O(n^2)` | Nested loops comparing all pairs | `n <= 2,000` |
| `O(2^n)` | Generating all subsets without memoization | `n <= 20` |

## Examples

### 1. Comparing `O(n^2)` vs `O(n)` duplicate detection

Checking every pair takes quadratic time, whereas tracking seen elements in a set drops the runtime to linear time at the cost of `O(n)` auxiliary space.

```python
def has_duplicate_quadratic(nums):
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):
            if nums[i] == nums[j]:
                return True
    return False

def has_duplicate_linear(nums):
    seen = set()
    for val in nums:
        if val in seen:
            return True
        seen.add(val)
    return False

sample = [4, 7, 1, 9, 7, 2]
assert has_duplicate_quadratic(sample) is True
assert has_duplicate_linear(sample) is True
print("Duplicate found:", has_duplicate_linear(sample))
# Expected output: Duplicate found: True
```

### 2. Logarithmic halving (`O(log n)`)

Whenever an algorithm divides the remaining work by a constant factor on each step, the number of steps grows logarithmically.

```python
def count_halvings(n):
    steps = 0
    while n > 1:
        n //= 2
        steps += 1
    return steps

print("Steps for 1024:", count_halvings(1024))
# Expected output: Steps for 1024: 10
```

## Common mistakes

- **Ignoring hidden loop costs**: Calling `x in list` or `list.pop(0)` inside a `for` loop of size `n` makes the loop `O(n^2)`, not `O(n)`.
- **Forgetting recursion stack memory**: Claiming DFS or recursive merge sort uses `O(1)` space when the call stack reaches `O(h)` or `O(log n)` depth.
- **Confusing `O(n + m)` with `O(n)`**: When a function takes two separate inputs of sizes `n` and `m` (such as merging two arrays or traversing a graph with `V` vertices and `E` edges), keep both variables: `O(V + E)`.
- **Assuming `O(1)` means fast in all cases**: Big-O hides constant factors; an `O(n)` solution with heavy hashing can occasionally trail a tiny cache-friendly loop on small `n`.

## Interview questions

1. **Why do we drop constant factors in Big-O notation?**  
   Big-O measures how runtime grows as `n` approaches infinity, independent of CPU speed or compiler optimizations. Multiplying by a constant does not change the growth curve.

2. **What is the difference between space complexity and auxiliary space?**  
   Space complexity includes both the input storage and extra memory used during execution, whereas auxiliary space measures only the temporary extra memory allocated by the algorithm.

3. **If a loop runs `n` times and an inner loop cuts its variable in half each step (`j = j // 2`), what is the time complexity?**  
   The outer loop runs `n` times and the inner loop runs `O(log n)` times per iteration, giving `O(n log n)` total time.

4. **Why is appending to a dynamic array (like Python `list` or C++ `vector`) `O(1)` amortized?**  
   Most appends write directly into pre-allocated capacity in `O(1)` time. Occasional capacity doubling copies `n` elements, and spreading that cost across the preceding `n` appends averages to `O(1)` per push.

5. **What is the time and space complexity of computing the `n`-th Fibonacci number with naive recursion?**  
   Time complexity is `O(2^n)` because each call branches into two overlapping subproblems, and space complexity is `O(n)` from the maximum recursion stack depth.

6. **How can you estimate which complexity will pass a coding test with `n = 10^5`?**  
   Most online judges execute roughly `10^7` to `10^8` simple operations per second, so `n = 10^5` requires `O(n)` or `O(n log n)` and will time out on `O(n^2)`.

## References

- [Python Documentation — timeit module](https://docs.python.org/3/library/timeit.html)
- [Python Design and History FAQ](https://docs.python.org/3/faq/design.html)
