---
topic_id: py-pandas-dataframes
skill: Python (Pandas & NumPy)
title: DataFrames, Indexing & Filtering (.loc/.iloc)
reference_links:
  - https://pandas.pydata.org/docs/user_guide/indexing.html
  - https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html
---

## Overview

In Python data analysis interviews and take-home assignments, **Pandas DataFrames** are the standard way to load, inspect, slice, and filter tabular datasets. Understanding the difference between **`.loc` (label-based)** and **`.iloc` (integer position-based)** indexing—and avoiding the classic `SettingWithCopyWarning`—is essential for writing bug-free data pipelines.

## Key concepts

- **Series vs DataFrame**:
  - A **Series** is a 1D labeled array (`df["revenue"]`); a **DataFrame** is a 2D table of Series sharing an index (`df[["region", "revenue"]]`).
- **Loading & Quick Inspection**:
  - `pd.read_csv("orders.csv", parse_dates=["order_date"])` or `pd.read_excel("report.xlsx", sheet_name="Sales")`.
  - Inspect shape, types, and summary stats with `df.shape`, `df.info()`, `df.head()`, and `df.describe()`.
- **`.loc` vs `.iloc`**:
  - **`.loc[row_labels, col_labels]`**: Selects by **explicit index/column labels**. Slices like `df.loc[0:2]` are **inclusive** of both endpoints (`0, 1, 2`).
  - **`.iloc[row_pos, col_pos]`**: Selects by **0-based integer position**. Slices like `df.iloc[0:2]` are **half-open** (`0, 1`, excluding `2`).
- **Boolean Filtering**:
  - Combine multiple conditions using `&` (AND), `|` (OR), and `~` (NOT), wrapping each condition in parentheses: `df[(df["region"] == "North") & (df["amount"] >= 1000)]`.
  - Use `.isin([...])` for membership checks and `.query("region == 'North' and amount >= 1000")` for readable expressions.

| Method | Indexing Style | Slice End Inclusive? | Best Used For |
| --- | --- | --- | --- |
| `df.loc[r, c]` | Label-based | Yes (`0:2` -> 3 rows) | Filtering with conditions & updating cells |
| `df.iloc[r, c]` | Integer position | No (`0:2` -> 2 rows) | Positional slicing (top `k` rows/cols) |
| `df[mask]` | Boolean Series | N/A | Row filtering by condition |
| `df.at[r, c]` | Single scalar label | N/A | Fast single-cell lookup/assignment |

## Examples

### 1. Loading and slicing a DataFrame with `.loc` and `.iloc`

<!-- norun -->
```python
import pandas as pd

df = pd.read_csv("sales.csv")
# Label-based filtering + explicit column selection (safe for assignment)
high_north = df.loc[(df["region"] == "North") & (df["amount"] >= 1000), ["order_id", "amount"]]
# First 3 rows, first 2 columns by position
sample = df.iloc[:3, :2]
```

### 2. Simulating `.loc`, `.iloc`, and boolean filtering in pure Python

```python
rows = [
    {"id": "A1", "region": "North", "amount": 1200},
    {"id": "A2", "region": "South", "amount": 800},
    {"id": "A3", "region": "North", "amount": 1500},
    {"id": "A4", "region": "West",  "amount": 600},
]

# Positional slice (like .iloc[0:2]) -> excludes index 2
iloc_slice = [r["id"] for r in rows[0:2]]

# Boolean filter + column projection (like .loc[mask, ["id", "amount"]])
loc_filtered = [
    (r["id"], r["amount"])
    for r in rows
    if r["region"] == "North" and r["amount"] >= 1000
]

print("iloc[0:2]:", iloc_slice)
print("loc filtered:", loc_filtered)
```

Expected output:

```text
iloc[0:2]: ['A1', 'A2']
loc filtered: [('A1', 1200), ('A3', 1500)]
```

## Common mistakes

- **Using Python `and` / `or` instead of `&` / `|` in Pandas masks**: `df["a"] > 1 and df["b"] < 5` raises `ValueError: The truth value of a Series is ambiguous`. Always use `&` / `|` with parentheses around each comparison.
- **Chained indexing assignment (`df[df["a"] > 0]["b"] = 10`)**: Triggers `SettingWithCopyWarning` and may fail to update the original DataFrame. Always write `df.loc[df["a"] > 0, "b"] = 10`.
- **Expecting `.loc[0:2]` to exclude `2`**: Label slicing in `.loc` includes the stop label, whereas `.iloc[0:2]` follows standard Python half-open slicing.
- **Forgetting `.copy()` when creating a subset**: When you intend to mutate a filtered subset (`sub = df[mask].copy()`), calling `.copy()` avoids `SettingWithCopyWarning`.

## Interview questions

1. **What is the difference between `.loc` and `.iloc` in Pandas?**
   `.loc` selects rows and columns by explicit labels (with inclusive end slices), whereas `.iloc` selects by 0-based integer positions (with exclusive end slices).
2. **Why does `df[df["age"] > 25]["salary"] = 50000` trigger `SettingWithCopyWarning`?**
   Chained indexing may operate on a temporary copy rather than the original DataFrame. Use single-step `.loc`: `df.loc[df["age"] > 25, "salary"] = 50000`.
3. **Why must you use `&` and `|` with parentheses instead of `and` and `or` when filtering DataFrames?**
   `and`/`or` evaluate single scalar booleans, whereas `&`/`|` perform element-wise bitwise boolean operations across Pandas Series, and parentheses are required because `&` has higher operator precedence than `==` or `>`.
4. **How do you select multiple non-adjacent columns cleanly?**
   Pass a list of column names: `df[["customer_id", "revenue"]]` or `df.loc[:, ["customer_id", "revenue"]]`.
5. **What is the difference between `df["col"]` and `df[["col"]]`?**
   `df["col"]` returns a 1D `Series`, whereas `df[["col"]]` returns a 2D `DataFrame` with one column.
6. **How do you filter rows where a column matches any value in a list `["North", "West"]`?**
   Use `.isin()`: `df[df["region"].isin(["North", "West"])]`.

## References

- [Pandas User Guide: Indexing and selecting data](https://pandas.pydata.org/docs/user_guide/indexing.html)
- [Pandas API Reference: read_csv](https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html)
