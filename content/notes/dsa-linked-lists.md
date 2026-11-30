---
topic_id: dsa-linked-lists
skill: Data Structures & Algorithms
title: Linked Lists & Fast/Slow Pointers
reference_links:
  - https://docs.python.org/3/tutorial/classes.html
  - https://docs.python.org/3/library/collections.html#collections.deque
---

## Overview

Linked lists test your pointer-manipulation accuracy in coding interviews. Unlike arrays, nodes are scattered in memory and connected via `next` references, so there is no `O(1)` random indexing—but inserting or deleting a node once you hold its predecessor takes `O(1)` time. Almost every linked-list interview question (reversing a list, finding the middle, detecting cycles, merging sorted lists) relies on two clean techniques: a **dummy head node** and **fast/slow pointers**.

## Key concepts

- **Singly vs. Doubly Linked List**: Each singly linked node holds `(val, next)`; doubly linked nodes also hold `prev`, enabling `O(1)` deletion when given only the node itself (crucial for LRU Cache).
- **Dummy (Sentinel) Node**: Creating `dummy = Node(0, head)` before modifying a list eliminates special-case `if head is None` or `if removing first node` bugs. Return `dummy.next` at the end.
- **In-Place Reversal**: Maintain three pointers (`prev`, `curr`, `nxt`) and flip `curr.next = prev` one node at a time in `O(n)` time and `O(1)` space.
- **Fast & Slow Pointers (Floyd's Tortoise and Hare)**: Move `slow` by 1 step and `fast` by 2 steps. When `fast` reaches the end, `slow` is at the middle. If a cycle exists, `fast` and `slow` are guaranteed to meet inside the cycle.

| Operation | Array | Singly Linked List | Doubly Linked List |
| --- | --- | --- | --- |
| Access `i`-th item | `O(1)` | `O(n)` | `O(n)` |
| Insert/delete at head | `O(n)` | `O(1)` | `O(1)` |
| Delete given node ref | `O(n)` | `O(n)` (need prev) | `O(1)` |
| Search by value | `O(n)` | `O(n)` | `O(n)` |

## Examples

### 1. Reversing a singly linked list iteratively

```python
class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def reverse_list(head):
    prev = None
    curr = head
    while curr:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev

def to_list(head):
    res = []
    while head:
        res.append(head.val)
        head = head.next
    return res

head = Node(1, Node(2, Node(3, Node(4))))
print("Reversed:", to_list(reverse_list(head)))
# Expected output: Reversed: [4, 3, 2, 1]
```

### 2. Cycle detection with Fast & Slow pointers

```python
class ListNode:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt

def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False

a = ListNode(1)
b = ListNode(2)
c = ListNode(3)
a.next = b
b.next = c
c.next = b  # cycle back to b
print("Has cycle:", has_cycle(a))
# Expected output: Has cycle: True
```

## Common mistakes

- **Losing the rest of the list before updating `curr.next`**: Always save `nxt = curr.next` before overwriting `curr.next = prev`.
- **Dereferencing `fast.next.next` without checking `fast and fast.next`**: Crashes with `AttributeError` / `NullPointerException` on even-length lists or single-node lists.
- **Checking `slow == fast` by value instead of node identity**: Two distinct nodes can have the same `val`; compare references (`slow is fast` in Python, `slow == fast` in Java/C++).
- **Forgetting to update `head` when the first node is removed**: Use a `dummy` node so head removal works identically to middle removal.

## Interview questions

1. **Why do fast and slow pointers always meet if a linked list has a cycle?**  
   Once both enter the cycle, the gap between `fast` and `slow` decreases by `1` step on every iteration (`+2 - 1 = +1`), so `fast` cannot jump over `slow` without landing on it.

2. **How do you find the exact starting node of a cycle after `slow` and `fast` meet?**  
   Reset one pointer to `head` and keep the other at the meeting point, then move both 1 step at a time. The node where they meet again is the cycle entry.

3. **How do you find the `k`-th node from the end in a single pass?**  
   Advance a `lead` pointer `k` steps ahead of `lag`, then move both together until `lead` reaches `None`; `lag` will sit at the `k`-th node from the end.

4. **Why is a doubly linked list used in an LRU Cache?**  
   Moving a recently accessed node to the front and evicting the tail node both require `O(1)` unlink and insert operations without scanning from `head`.

5. **When is an array preferred over a linked list?**  
   Almost always for general storage: arrays give `O(1)` random access, use less memory (no `next` pointers), and have far better CPU cache locality.

## References

- [Python Tutorial — Classes](https://docs.python.org/3/tutorial/classes.html)
- [Python Standard Library — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque)
