---
topic_id: dsa-hashing-maps
skill: Data Structures & Algorithms
title: HashMaps & HashSets
reference_links:
  - https://docs.python.org/3/library/stdtypes.html#mapping-types-dict
  - https://docs.python.org/3/library/collections.html
---

## Overview

Hash maps (`dict` in Python, `HashMap` in Java, `unordered_map` in C++) and hash sets (`set`) are the #1 tool for turning `O(n^2)` nested loops into `O(n)` solutions. Whenever an interview problem asks you to check membership, count frequencies, group anagrams, or find a complement such as Two Sum, hashing is usually the cleanest path to an optimal answer.

## Key concepts

- **Hash Function & Buckets**: A hash function converts a key into an array index (bucket) so lookups, insertions, and deletions take **`O(1)` average time**.
- **Collisions**: Two distinct keys can map to the same bucket. Implementations resolve collisions via **chaining** (linked list or small tree per bucket) or **open addressing** (probing for the next free slot).
- **Worst-Case Complexity**: If a malicious input forces all keys into one bucket, operations degrade to `O(n)`, though randomized hashing or treeified buckets mitigate this in practice.
- **Immutable Keys**: Keys in a hash map or set must have a stable hash (`int`, `str`, `tuple` of immutables). Mutable lists cannot be dictionary keys.
- **Prefix Sum + HashMap**: Storing `prefix_sum -> count` lets you count subarrays summing to `k` in `O(n)` even when negative numbers exist.

| Structure | Stores | Lookup | Ordering |
| --- | --- | --- | --- |
| `set` / `HashSet` | Unique keys only | `O(1)` avg | Unordered |
| `dict` / `HashMap` | Key -> Value pairs | `O(1)` avg | Insertion order (Python 3.7+) |
| `TreeMap` / balanced BST | Sorted Key -> Value | `O(log n)` | Sorted by key |

## Examples

### 1. Classic Two Sum in `O(n)` time

```python
def two_sum(nums, target):
    index_by_val = {}
    for i, val in enumerate(nums):
        need = target - val
        if need in index_by_val:
            return [index_by_val[need], i]
        index_by_val[val] = i
    return []

print("Two sum indices:", two_sum([7, 2, 11, 15], 9))
# Expected output: Two sum indices: [0, 1]
```

### 2. Counting subarrays with sum equal to `k` (works with negatives)

```python
from collections import defaultdict

def count_subarrays_with_sum(nums, k):
    prefix_counts = defaultdict(int)
    prefix_counts[0] = 1
    running = 0
    total = 0
    for val in nums:
        running += val
        total += prefix_counts[running - k]
        prefix_counts[running] += 1
    return total

print("Subarrays summing to 3:", count_subarrays_with_sum([1, 2, -1, 2, 1], 3))
# Expected output: Subarrays summing to 3: 3
```

## Common mistakes

- **Putting `prefix_counts[running] += 1` before checking `running - k`**: When `k = 0`, updating the map before querying counts the empty prefix of the current element against itself.
- **Checking membership in a `list` instead of a `set`**: `x in my_list` is `O(n)`, whereas `x in my_set` is `O(1)` average.
- **Mutating a dictionary while iterating over its keys**: Adding or removing keys during iteration raises a runtime error; iterate over `list(d.keys())` or build a new map.
- **Assuming `HashMap` keeps keys sorted**: If the problem asks for range queries or sorted output, you either need a sorted structure (`O(log n)`) or an `O(k log k)` sort afterward.

## Interview questions

1. **How does a HashMap achieve `O(1)` average lookup?**  
   It computes an integer hash of the key, maps it via modulo/bitmask to a bucket array index, and checks only the entries in that bucket.

2. **What happens when the load factor exceeds the threshold?**  
   The hash table allocates a larger bucket array (typically double the size) and rehashes existing entries into the new buckets so average chain lengths stay small.

3. **Why must hash map keys be immutable?**  
   If a key's value changes after insertion, its hash code changes, so future lookups look in the wrong bucket and fail to find the entry.

4. **How do you solve "Group Anagrams" efficiently?**  
   Use a canonical key for each word—either its sorted character tuple (`O(L log L)` per word) or a 26-letter frequency tuple (`O(L)` per word)—and append words into a `dict` of lists.

5. **When is a balanced BST (`TreeMap`) better than a `HashMap`?**  
   When you need keys in sorted order, predecessor/successor queries, or guaranteed `O(log n)` worst-case bounds without hash collision risk.

6. **In the subarray sum `k` problem, why do we initialize `prefix_counts[0] = 1`?**  
   It accounts for subarrays that start at index `0` and already sum to `k` (`running - k == 0`).

## References

- [Python Standard Library — Mapping Types (dict)](https://docs.python.org/3/library/stdtypes.html#mapping-types-dict)
- [Python Standard Library — collections module](https://docs.python.org/3/library/collections.html)
