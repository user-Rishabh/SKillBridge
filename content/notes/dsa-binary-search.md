---
topic_id: dsa-binary-search
skill: Data Structures & Algorithms
title: Binary Search & Search on Answer
reference_links:
  - https://docs.python.org/3/library/bisect.html
  - https://docs.python.org/3/library/stdtypes.html
---

## Overview

Binary search is not just for finding a number in a sorted array. In placement interviews, one of the most important medium-level patterns is **Binary Search on Answer**: whenever you can test whether a candidate value `x` is feasible in `O(n)` time and the feasibility function is monotonic (`False, False, ..., True, True`), binary search finds the minimum or maximum valid answer in `O(n log R)` time instead of `O(n * R)`.

## Key concepts

- **Loop Invariant (`lo <= hi` vs `lo < hi`)**: Pick one style and stick to it. For exact match or lower/upper bound, `lo <= hi` with `mid = lo + (hi - lo) // 2` avoids overflow in C++/Java and prevents infinite loops.
- **Lower Bound (First True / First `>= target`)**: Keep a `best = -1` (or `n`) variable. Whenever `nums[mid] >= target`, record `best = mid` and search left (`hi = mid - 1`) to see if an earlier index also qualifies.
- **Rotated Sorted Array**: Even after rotation, at least one half (`[lo..mid]` or `[mid..hi]`) is guaranteed to be sorted. Check which half is sorted, see if `target` lies inside it, and discard the other half.
- **Search on Answer**: Identify the minimum possible answer `lo` and maximum possible answer `hi`, write a `can_finish(mid)` helper, and binary search for the boundary.

| Variant | Condition to Go Left | Time Complexity |
| --- | --- | --- |
| Exact search | `nums[mid] > target` | `O(log n)` |
| Lower bound (`>= target`) | `nums[mid] >= target` (save `mid`) | `O(log n)` |
| Upper bound (`> target`) | `nums[mid] > target` (save `mid`) | `O(log n)` |
| Search on answer | `is_feasible(mid)` is `True` (minimization) | `O(n log(hi - lo))` |

## Examples

### 1. Lower bound (first index where `nums[i] >= target`)

```python
def lower_bound(nums, target):
    lo, hi = 0, len(nums) - 1
    ans = len(nums)
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if nums[mid] >= target:
            ans = mid
            hi = mid - 1
        else:
            lo = mid + 1
    return ans

print("First >= 6:", lower_bound([1, 3, 6, 6, 8, 10], 6))
# Expected output: First >= 6: 2
```

### 2. Binary Search on Answer (minimum eating/processing speed)

Given task batches `piles` and `h` hours, find the minimum integer rate `k` per hour to finish all piles (`ceil(pile / k)` hours per pile).

```python
def min_rate(piles, h):
    def can_finish(rate):
        hours = sum((p + rate - 1) // rate for p in piles)
        return hours <= h

    lo, hi = 1, max(piles)
    ans = hi
    while lo <= hi:
        mid = lo + (hi - lo) // 2
        if can_finish(mid):
            ans = mid
            hi = mid - 1
        else:
            lo = mid + 1
    return ans

print("Minimum rate:", min_rate([3, 6, 7, 11], 8))
# Expected output: Minimum rate: 4
```

## Common mistakes

- **Infinite loop when `lo = mid` or `hi = mid`**: Using `lo < hi` with `mid = (lo + hi) // 2` and `lo = mid` stalls forever when `hi == lo + 1`. Keeping `lo <= hi`, `lo = mid + 1`, `hi = mid - 1`, and an `ans` variable eliminates this bug completely.
- **Integer overflow in `(lo + hi) // 2` (C++/Java)**: Always write `lo + (hi - lo) // 2`.
- **Applying binary search without monotonicity**: If `can_finish(x)` can flip `True -> False -> True`, binary search is invalid.
- **Wrong search bounds on answer**: Setting `lo = 0` when rate must be at least `1` causes division by zero; setting `hi` too small misses valid answers.

## Interview questions

1. **Why do we write `lo + (hi - lo) // 2` instead of `(lo + hi) // 2`?**  
   In fixed-width integer languages like C++ and Java, `lo + hi` can overflow 32-bit signed `int` when both indices are near `2 * 10^9`, whereas `lo + (hi - lo) // 2` never overflows.

2. **How do you find both the first and last occurrence of `target` in a sorted array?**  
   Run binary search twice: once saving `mid` and moving `hi = mid - 1` on match (first occurrence), and once saving `mid` and moving `lo = mid + 1` on match (last occurrence).

3. **How does search work in a rotated sorted array with distinct elements?**  
   Compare `nums[lo]` and `nums[mid]`. If `nums[lo] <= nums[mid]`, the left half is sorted; otherwise the right half is sorted. Check whether `target` falls inside the sorted half to decide which half to keep.

4. **What condition must hold to use Binary Search on Answer?**  
   The feasibility check must be monotonic: if value `x` works, every value `>= x` (for minimization) or `<= x` (for maximization) must also work.

5. **What is the time complexity of `min_rate` over `n` piles with maximum pile size `M`?**  
   The binary search runs `O(log M)` iterations and each `can_finish` check scans `n` piles, giving `O(n log M)` total time and `O(1)` extra space.

## References

- [Python Standard Library — bisect (Array Bisection Algorithm)](https://docs.python.org/3/library/bisect.html)
- [Python Standard Library — Built-in Types](https://docs.python.org/3/library/stdtypes.html)
