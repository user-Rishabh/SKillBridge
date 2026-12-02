---
topic_id: py-numpy-vectorization
skill: Python (Pandas & NumPy)
title: NumPy Arrays & Vectorized Math
reference_links:
  - https://numpy.org/doc/stable/user/absolute_beginners.html
  - https://numpy.org/doc/stable/user/basics.broadcasting.html
---

## Overview

Python `for` loops process elements one by one with interpreter overhead, making them painfully slow on datasets with hundreds of thousands of rows. **NumPy** stores homogeneous numerical data in contiguous C-level memory (`ndarray`) and executes **vectorized operations** and **broadcasting** orders of magnitude faster—forming the numerical engine underneath Pandas and scikit-learn.

## Key concepts

- **`ndarray` vs Python `list`**:
  - A Python list stores pointers to heterogeneous objects scattered in memory.
  - A NumPy `ndarray` stores fixed-type values (`int64`, `float64`) contiguously, enabling SIMD/C-speed math across entire arrays without Python loops.
- **Vectorized Operations & `ufuncs`**:
  - `prices * 1.18` or `np.log1p(revenues)` applies element-wise math across all elements at once.
  - `np.where(condition, x, y)` acts as a vectorized `if/else` (e.g., `np.where(scores >= 50, "Pass", "Fail")`).
  - `np.select(condlist, choicelist, default=...)` handles multi-branch tiering cleanly without `df.apply()`.
- **Broadcasting**:
  - NumPy automatically stretches smaller arrays across larger ones when trailing dimensions are equal or `1` (e.g., subtracting a 1D column-mean vector `(3,)` from a 2D matrix `(100, 3)`).
- **Aggregations & `axis`**:
  - `axis=0` collapses **down rows** (giving one result per column).
  - `axis=1` collapses **across columns** (giving one result per row).
- **Views vs Copies**:
  - Basic slicing (`arr[1:4]`) returns a **view** (mutating it modifies `arr`), whereas fancy/boolean indexing (`arr[arr > 0]`) returns a **copy**.

| Operation | Slow Loop / `.apply()` | Fast Vectorized NumPy |
| --- | --- | --- |
| Conditional label | `df.apply(lambda r: ...)` | `np.where(cond, "A", "B")` |
| Multi-tier banding | Nested `if/elif` in `apply` | `np.select([c1, c2], [v1, v2], "Other")` |
| Z-score normalize | Loop over rows & columns | `(X - X.mean(axis=0)) / X.std(axis=0)` |
| Dot product | `sum(a*b for a,b in ...)` | `np.dot(a, b)` or `a @ b` |

## Examples

### 1. Vectorized conditional logic and column normalization in NumPy

<!-- norun -->
```python
import numpy as np

scores = np.array([[80, 90], [60, 70], [100, 110]], dtype=float)
# Broadcast column means (shape (2,)) across rows (shape (3, 2))
centered = scores - scores.mean(axis=0)
# Vectorized pass/fail flag
labels = np.where(scores[:, 0] >= 75, "High", "Standard")
```

### 2. Comparing loop-style vs vectorized/broadcasting logic in Python

```python
matrix = [
    [80.0, 90.0],
    [60.0, 70.0],
    [100.0, 110.0],
]

# Column-wise mean (axis=0): collapses down rows
n_rows = len(matrix)
n_cols = len(matrix[0])
col_means = [sum(matrix[r][c] for r in range(n_rows)) / n_rows for c in range(n_cols)]

# Broadcasting col_means across every row
centered = [[round(row[c] - col_means[c], 2) for c in range(n_cols)] for row in matrix]

# np.where equivalent on first column >= 75
labels = ["High" if row[0] >= 75 else "Standard" for row in matrix]

print("Column means (axis=0):", col_means)
print("Centered matrix:", centered)
print("Labels:", labels)
```

Expected output:

```text
Column means (axis=0): [80.0, 90.0]
Centered matrix: [[0.0, 0.0], [-20.0, -20.0], [20.0, 20.0]]
Labels: ['High', 'Standard', 'High']
```

## Common mistakes

- **Using `df.apply(..., axis=1)` when vectorized NumPy/Pandas works**: `apply(axis=1)` is essentially a hidden Python `for` loop and can be 50–100x slower than `np.where` or `np.select`.
- **Confusing `axis=0` and `axis=1`**: Remember `axis=0` operates *along* the row axis (producing one value per column), while `axis=1` operates *along* the column axis (producing one value per row).
- **Mutating a slice without realizing it is a view**: Modifying `sub = arr[:3]; sub[0] = 99` mutates the original `arr` unless you call `.copy()`.
- **Integer overflow or truncation in fixed dtypes**: Assigning `1.7` into an `int64` NumPy array silently truncates it to `1`.

## Interview questions

1. **Why is NumPy vectorization so much faster than a Python `for` loop?**
   NumPy stores homogeneous data in contiguous memory and delegates element-wise loops to compiled C/SIMD routines, eliminating Python's per-iteration type checking and interpreter overhead.
2. **What is Broadcasting in NumPy?**
   A set of rules allowing NumPy to perform arithmetic on arrays of different shapes by virtually stretching dimensions of size `1` (or missing leading dimensions) without copying memory.
3. **In `np.mean(X, axis=0)` vs `np.mean(X, axis=1)` for a 2D table, what does each return?**
   `axis=0` collapses rows to return the mean of each **column**; `axis=1` collapses columns to return the mean of each **row**.
4. **How do you replace slow `df.apply(lambda row: ...)` conditional logic with NumPy?**
   Use `np.where(condition, true_val, false_val)` for 2 outcomes, or `np.select(conditions, choices, default=...)` for 3+ branches.
5. **What is the difference between a NumPy view and a copy?**
   A view shares the underlying memory buffer with the original array (so edits affect both), whereas a copy allocates separate memory. Basic slicing creates views; boolean/fancy indexing creates copies.
6. **What happens if you put a string into an existing integer `ndarray`?**
   NumPy arrays are single-dtype; either an error is raised or the entire array is upcast to a string/object dtype if reconstructed.

## References

- [NumPy Documentation: Absolute basics for beginners](https://numpy.org/doc/stable/user/absolute_beginners.html)
- [NumPy Documentation: Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html)
