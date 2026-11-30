---
topic_id: dsa-arrays-two-pointers
skill: Data Structures & Algorithms
title: Arrays, Two Pointers & Sliding Window
reference_links:
  - https://docs.python.org/3/tutorial/datastructures.html
  - https://docs.python.org/3/library/stdtypes.html
---

## Overview

Arrays are the most common data structure in campus placement coding rounds. Many array problems look like `O(n^2)` nested-loop searches at first glance, but can be reduced to `O(n)` time and `O(1)` space using **two pointers** or a **sliding window**. Mastering these two patterns lets you solve subarray sums, palindrome checks, pair sums, and deduplication problems cleanly under interview time pressure.

## Key concepts

- **Contiguous Memory**: Arrays store elements side by side, giving `O(1)` random access by index, while inserting or deleting in the middle shifts elements in `O(n)` time.
- **Opposite-Ends Two Pointers**: Place `left = 0` and `right = n - 1` and move them inward based on a condition. This works naturally on **sorted** arrays (pair sum) or symmetric checks (palindromes).
- **Same-Direction (Slow/Fast) Pointers**: Both pointers start at the left; `fast` scans every element while `slow` marks the boundary of valid/kept elements (in-place deduplication or partitioning).
- **Fixed-Size Sliding Window**: Keep a window of exact length `k`. Slide it by adding `arr[right]` and subtracting `arr[right - k]`, updating the result in `O(1)` per step.
- **Variable-Size Sliding Window**: Expand `right` to include elements, and shrink `left` while a constraint is violated (valid when all numbers are non-negative or when tracking character counts).

| Pattern | Typical Use Case | Time | Space |
| --- | --- | --- | --- |
| Opposite pointers | Two-sum in sorted array, container with most water | `O(n)` | `O(1)` |
| Slow/fast pointers | Remove duplicates in-place, move zeroes | `O(n)` | `O(1)` |
| Fixed window | Maximum sum of subarray of size `k` | `O(n)` | `O(1)` |
| Variable window | Longest substring without repeating characters | `O(n)` | `O(k)` |

## Examples

### 1. Opposite-end two pointers on a sorted array

```python
def two_sum_sorted(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        total = nums[left] + nums[right]
        if total == target:
            return (left, right)
        if total < target:
            left += 1
        else:
            right -= 1
    return None

print("Pair indices:", two_sum_sorted([2, 5, 8, 12, 19], 17))
# Expected output: Pair indices: (1, 3)
```

### 2. Fixed-size sliding window maximum sum

```python
def max_window_sum(nums, k):
    if k <= 0 or k > len(nums):
        return None
    window_sum = sum(nums[:k])
    best = window_sum
    for right in range(k, len(nums)):
        window_sum += nums[right] - nums[right - k]
        if window_sum > best:
            best = window_sum
    return best

print("Max sum of size 3:", max_window_sum([3, 1, 5, 2, 8, 1], 3))
# Expected output: Max sum of size 3: 15
```

### 3. Variable-size sliding window (longest unique substring)

```python
def longest_unique_substring(s):
    last_seen = {}
    left = 0
    best = 0
    for right, ch in enumerate(s):
        if ch in last_seen and last_seen[ch] >= left:
            left = last_seen[ch] + 1
        last_seen[ch] = right
        best = max(best, right - left + 1)
    return best

print("Longest unique length:", longest_unique_substring("abcabcbb"))
# Expected output: Longest unique length: 3
```

## Common mistakes

- **Using variable sliding window with negative numbers for target sum**: Shrinking `left` assumes the sum decreases when elements are removed, which breaks when negative values are present. Use prefix sums + a hash map instead.
- **Forgetting `last_seen[ch] >= left` in unique substring problems**: Moving `left` backward to an older occurrence corrupts the window invariant.
- **Off-by-one window length**: A window from `left` to `right` inclusive has length `right - left + 1`, not `right - left`.
- **Recomputing `sum(nums[left:right+1])` inside the loop**: Slicing and summing inside a loop turns an `O(n)` sliding window into `O(n * k)`.

## Interview questions

1. **Why does the two-pointer pair-sum algorithm fail on an unsorted array?**  
   Because moving `left` right only guarantees a larger sum (and moving `right` left a smaller sum) when the array is sorted. On an unsorted array, use a hash map or sort first if indices can change.

2. **How do you remove duplicates from a sorted array in-place with `O(1)` extra space?**  
   Keep a `write` pointer at index `1` and scan `read` from `1` to `n - 1`. Whenever `nums[read] != nums[write - 1]`, copy `nums[read]` to `nums[write]` and increment `write`.

3. **What is the time complexity of a variable-size sliding window that has a `while` loop inside a `for` loop?**  
   It is still `O(n)` because `right` moves forward `n` times and `left` also moves forward at most `n` times across the entire execution, never backward.

4. **When should you prefer prefix sums over a sliding window?**  
   When the array contains negative numbers or zeroes and you need to count subarrays matching an exact sum, because window monotonicity no longer holds.

5. **How do you handle `k > len(nums)` in a fixed-size sliding window?**  
   Check `if k <= 0 or k > len(nums)` upfront and return an explicit invalid/empty result rather than slicing silently.

6. **Can two pointers be used on strings?**  
   Yes. Palindrome verification, reversing words or characters in-place, and merging string tokens all use the same two-pointer mechanics.

## References

- [Python Tutorial — Data Structures (Lists)](https://docs.python.org/3/tutorial/datastructures.html)
- [Python Standard Library — Built-in Types](https://docs.python.org/3/library/stdtypes.html)
