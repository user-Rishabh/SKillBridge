---
topic_id: dsa-stacks-queues
skill: Data Structures & Algorithms
title: Stacks, Queues & Monotonic Stack
reference_links:
  - https://docs.python.org/3/library/collections.html#collections.deque
  - https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks
---

## Overview

Stacks and queues restrict where you add and remove items, and that restriction makes them ideal for parsing expressions, tracking undo history, running breadth-first search, and solving "next greater element" problems. In placement interviews, recognizing when to use a **monotonic stack** or a **double-ended queue (`deque`)** often turns a tricky `O(n^2)` array problem into a clean `O(n)` pass.

## Key concepts

- **Stack (LIFO — Last In, First Out)**: Supports `push` and `pop` at the top in `O(1)` time. Used for balanced parentheses, expression evaluation, DFS, and backtracking.
- **Queue (FIFO — First In, First Out)**: Supports `enqueue` at the back and `dequeue` at the front in `O(1)` time using a circular buffer or `collections.deque`. Never use `list.pop(0)` in Python (`O(n)`).
- **Monotonic Stack**: A stack whose elements stay strictly increasing or decreasing. Each element is pushed once and popped at most once, guaranteeing **`O(n)` total time** for Next Greater Element, Daily Temperatures, and Largest Rectangle in Histogram.
- **Monotonic Deque**: A `deque` that maintains candidates in sorted order from both ends, solving **Sliding Window Maximum** in `O(n)` time.

| Structure | Insert | Remove | Primary Interview Uses |
| --- | --- | --- | --- |
| Stack (`list`) | `append` `O(1)` | `pop` `O(1)` | Valid brackets, postfix eval, DFS |
| Queue (`deque`) | `append` `O(1)` | `popleft` `O(1)` | BFS, level-order traversal |
| Monotonic Stack | `O(1)` amortized | `O(1)` amortized | Next greater/smaller element |

## Examples

### 1. Balanced parentheses checker

```python
def is_valid_brackets(s):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for ch in s:
        if ch in "([{":
            stack.append(ch)
        elif ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0

print("Valid ({[]}):", is_valid_brackets("({[]})"))
print("Valid ([)]:", is_valid_brackets("([)]"))
# Expected output:
# Valid ({[]}): True
# Valid ([)]: False
```

### 2. Next Greater Element using a monotonic decreasing stack

```python
def next_greater_elements(nums):
    result = [-1] * len(nums)
    stack = []  # stores indices whose next greater element is not yet found
    for i, val in enumerate(nums):
        while stack and nums[stack[-1]] < val:
            idx = stack.pop()
            result[idx] = val
        stack.append(i)
    return result

print("Next greater:", next_greater_elements([2, 1, 5, 3, 6]))
# Expected output: Next greater: [5, 5, 6, 6, -1]
```

## Common mistakes

- **Using `list.pop(0)` for a queue**: Shifting all remaining items makes BFS `O(V^2)` instead of `O(V + E)`. Always use `collections.deque` with `popleft()`.
- **Popping from an empty stack**: Always check `if not stack:` before `stack[-1]` or `stack.pop()`.
- **Storing values instead of indices in a monotonic stack**: Storing indices lets you compute both the value (`nums[idx]`) and the distance (`i - idx`) for problems like Daily Temperatures.
- **Forgetting remaining items on the stack**: In Next Greater Element, indices left on the stack at the end have no greater element to their right, so initializing `result = [-1] * n` handles them automatically.

## Interview questions

1. **How can you implement a queue using two stacks?**  
   Push new items onto an `in_stack`. When dequeuing, if `out_stack` is empty, pop all items from `in_stack` and push them onto `out_stack`, then pop from `out_stack`. Each element moves at most twice, giving `O(1)` amortized time.

2. **Why is a monotonic stack `O(n)` even though it has a `while` loop inside a `for` loop?**  
   Every index is pushed onto the stack once and popped at most once across the entire run, so total inner-loop pops cannot exceed `n`.

3. **How do you support `getMin()` in `O(1)` time in a stack?**  
   Maintain a second stack (or store `(value, current_min)` pairs on the main stack) that tracks the minimum seen up to each depth.

4. **When would you use a `deque` instead of a standard queue?**  
   When you need `O(1)` insertion and removal at **both** ends—such as Sliding Window Maximum or 0-1 BFS.

5. **What happens if you forget to check `len(stack) == 0` at the end of a bracket validator?**  
   Inputs with unclosed opening brackets like `"((("` would wrongly return `True`.

## References

- [Python Standard Library — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque)
- [Python Tutorial — Using Lists as Stacks](https://docs.python.org/3/tutorial/datastructures.html#using-lists-as-stacks)
