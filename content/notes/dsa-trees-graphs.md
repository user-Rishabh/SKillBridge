---
topic_id: dsa-trees-graphs
skill: Data Structures & Algorithms
title: Trees, BSTs & Graph Traversals (BFS/DFS)
reference_links:
  - https://docs.python.org/3/library/collections.html#collections.deque
  - https://docs.python.org/3/tutorial/datastructures.html#dictionaries
---

## Overview

Trees and graphs model hierarchical and networked relationships—org charts, file systems, dependencies, and shortest paths. In placement interviews, almost every tree or graph problem boils down to choosing between **DFS** (recursion or stack) and **BFS** (queue), plus knowing the **Binary Search Tree (BST)** ordering property (`left < root < right`).

## Key concepts

- **Tree Traversals**:
  - **Preorder** (`Root -> Left -> Right`): copying/serializing a tree.
  - **Inorder** (`Left -> Root -> Right`): visits a **BST in sorted ascending order**.
  - **Postorder** (`Left -> Right -> Root`): computing bottom-up properties (height, subtree sum, deleting nodes).
  - **Level-order (BFS)**: visits nodes level by level using a `deque` queue.
- **Graph Representations**: Prefer an **adjacency list** (`dict` or list of lists, `O(V + E)` space) over an adjacency matrix (`O(V^2)` space) for sparse interview graphs.
- **DFS vs. BFS on Graphs**: Always maintain a `visited` set **before** (for BFS) or **upon** visiting a node so cycles never cause infinite loops. BFS finds the **shortest path in unweighted graphs**; DFS detects cycles, connected components, and topological order.

| Traversal | Backing Structure | Best For | Time / Space |
| --- | --- | --- | --- |
| Tree DFS | Call stack | Height, path sums, BST validation | `O(n)` / `O(h)` |
| Tree BFS | `deque` | Level averages, min depth | `O(n)` / `O(w)` |
| Graph BFS | `deque` + `visited` | Unweighted shortest path | `O(V + E)` / `O(V)` |
| Graph DFS | Stack / recursion + `visited` | Connected components, cycle check | `O(V + E)` / `O(V)` |

## Examples

### 1. Tree height & BST validation (`min < val < max`)

```python
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def is_valid_bst(node, low=float("-inf"), high=float("inf")):
    if not node:
        return True
    if not (low < node.val < high):
        return False
    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)

root = TreeNode(8, TreeNode(4, TreeNode(2), TreeNode(6)), TreeNode(12))
print("Valid BST:", is_valid_bst(root))
# Expected output: Valid BST: True
```

### 2. BFS shortest path in an unweighted graph

```python
from collections import deque

def shortest_path_len(adj, start, target):
    if start == target:
        return 0
    visited = {start}
    queue = deque([(start, 0)])
    while queue:
        node, dist = queue.popleft()
        for nxt in adj.get(node, []):
            if nxt == target:
                return dist + 1
            if nxt not in visited:
                visited.add(nxt)
                queue.append((nxt, dist + 1))
    return -1

graph = {0: [1, 2], 1: [0, 3], 2: [0, 3], 3: [1, 2, 4], 4: [3]}
print("Shortest 0 -> 4:", shortest_path_len(graph, 0, 4))
# Expected output: Shortest 0 -> 4: 3
```

## Common mistakes

- **Validating a BST by checking only `node.left.val < node.val < node.right.val`**: That misses violations deeper in subtrees (e.g., a node in the right subtree smaller than the root). Always pass `(low, high)` bounds down the recursion.
- **Marking `visited` on pop instead of on push in BFS**: Marking on pop allows the same node to be queued multiple times by different neighbors, causing `O(E)` duplicate work or TLE.
- **Forgetting disconnected components in graphs**: A single BFS/DFS from node `0` misses isolated subgraphs; loop over all vertices `0..n-1` when counting components.
- **Using `list.pop(0)` in BFS**: Degrades BFS from `O(V + E)` to `O(V^2)`.

## Interview questions

1. **Why does inorder traversal of a BST produce sorted output?**  
   Because every node in the left subtree is smaller than the root, and every node in the right subtree is larger, so visiting `Left -> Root -> Right` recursively outputs elements in ascending order.

2. **When should you use BFS instead of DFS?**  
   Use BFS when you need the shortest path (minimum number of edges) in an unweighted graph or need to process a tree level by level.

3. **How do you detect a cycle in an undirected graph vs. a directed graph?**  
   In an undirected graph, track the `parent` in DFS/BFS—seeing a visited neighbor that is not `parent` indicates a cycle. In a directed graph, track nodes on the **current recursion stack** (`visiting` vs `visited`); seeing a `visiting` node indicates a cycle.

4. **What is the worst-case time complexity of searching a BST?**  
   `O(n)` if the tree is completely skewed like a linked list; `O(log n)` if the tree is height-balanced.

5. **How does Kahn's algorithm perform topological sort?**  
   It computes in-degrees for all vertices, pushes `in_degree == 0` vertices into a queue, and repeatedly pops a vertex while decrementing its neighbors' in-degrees. If fewer than `V` vertices are processed, the graph has a cycle.

## References

- [Python Standard Library — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque)
- [Python Tutorial — Dictionaries](https://docs.python.org/3/tutorial/datastructures.html#dictionaries)
