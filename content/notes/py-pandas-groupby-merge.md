---
topic_id: py-pandas-groupby-merge
skill: Python (Pandas & NumPy)
title: GroupBy Aggregations & Merging Tables
reference_links:
  - https://pandas.pydata.org/docs/user_guide/groupby.html
  - https://pandas.pydata.org/docs/user_guide/merging.html
---

## Overview

Data analysts rarely work with a single isolated table. You routinely join orders with customers (`pd.merge`), compute multi-metric KPIs per segment (`groupby().agg()`), and reshape long data into cross-tabs (`pivot_table`). Interviewers frequently ask you to translate SQL `JOIN` + `GROUP BY` queries directly into Pandas.

## Key concepts

- **Split-Apply-Combine (`groupby`)**:
  - **Split** rows into groups by key(s), **Apply** an aggregation (`sum`, `mean`, `nunique`, `count`), and **Combine** the results into a summary table.
  - Use **named aggregations** for clean flat column names:
    `df.groupby("region", as_index=False).agg(total_rev=("revenue", "sum"), orders=("order_id", "nunique"))`.
- **`transform` vs `agg`**:
  - `agg` collapses each group into **one summary row**.
  - `transform` broadcasts the group aggregate **back to every original row** (e.g., computing each order's `% of regional revenue` without merging back).
- **Joining Tables (`pd.merge`)**:
  - `pd.merge(orders, users, on="user_id", how="left")` mirrors SQL `LEFT JOIN`.
  - Use `left_on` / `right_on` when join keys have different names, and `validate="many_to_one"` to catch accidental row-multiplying many-to-many joins!
- **Stacking (`pd.concat`)**:
  - `pd.concat([jan_df, feb_df], ignore_index=True)` stacks DataFrames with matching columns vertically (`UNION ALL` equivalent).

| Pandas Operation | SQL Equivalent | Key Parameter |
| --- | --- | --- |
| `groupby().agg(...)` | `GROUP BY` + aggregates | `as_index=False` keeps keys as columns |
| `groupby().transform("sum")` | `SUM(...) OVER (PARTITION BY ...)` | Returns same row count as input |
| `pd.merge(..., how="left")` | `LEFT JOIN` | `validate="many_to_one"` prevents explosion |
| `pd.concat([df1, df2])` | `UNION ALL` | `ignore_index=True` resets row index |

## Examples

### 1. Named `groupby().agg()` and safe `pd.merge` in Pandas

<!-- norun -->
```python
import pandas as pd

joined = pd.merge(orders, customers, on="customer_id", how="left", validate="many_to_one")
summary = (
    joined.groupby("segment", as_index=False)
    .agg(total_revenue=("amount", "sum"), unique_buyers=("customer_id", "nunique"))
    .sort_values("total_revenue", ascending=False)
)
```

### 2. Simulating `LEFT JOIN`, `groupby().agg()`, and `transform()` in Python

```python
customers = {"C1": "Enterprise", "C2": "SMB"}
orders = [
    {"order_id": 10, "cust_id": "C1", "amount": 500},
    {"order_id": 11, "cust_id": "C1", "amount": 300},
    {"order_id": 12, "cust_id": "C2", "amount": 200},
    {"order_id": 13, "cust_id": "C9", "amount": 100},  # unmatched key
]

# 1. Left join orders -> customers
joined = [
    {**o, "segment": customers.get(o["cust_id"], "Unknown")}
    for o in orders
]

# 2. GroupBy agg: total_revenue and order_count per segment
agg = {}
for row in joined:
    seg = row["segment"]
    entry = agg.setdefault(seg, {"total_rev": 0, "orders": 0})
    entry["total_rev"] += row["amount"]
    entry["orders"] += 1

print("GroupBy Summary:", agg)

# 3. Transform-style share of segment total attached to each order
for row in joined:
    seg_total = agg[row["segment"]]["total_rev"]
    row["pct_of_segment"] = round((row["amount"] / seg_total) * 100, 1)
print("With transform share:", [(r["order_id"], r["segment"], r["pct_of_segment"]) for r in joined])
```

Expected output:

```text
GroupBy Summary: {'Enterprise': {'total_rev': 800, 'orders': 2}, 'SMB': {'total_rev': 200, 'orders': 1}, 'Unknown': {'total_rev': 100, 'orders': 1}}
With transform share: [(10, 'Enterprise', 62.5), (11, 'Enterprise', 37.5), (12, 'SMB', 100.0), (13, 'Unknown', 100.0)]
```

## Common mistakes

- **Accidental row explosion on `pd.merge`**: Joining on a non-unique key in both tables creates a Cartesian product per key; always pass `validate="many_to_one"` or check `.duplicated()` on the lookup table first.
- **`count()` vs `nunique()` vs `size()`**: `count()` skips `NaN`, `size()` counts all rows including `NaN`, and `nunique()` counts distinct non-null values.
- **Forgetting `dropna=False` in `groupby`**: By default, `df.groupby("region")` silently drops rows where `region` is `NaN`; pass `dropna=False` to audit missing categories.
- **Losing join keys as the DataFrame index**: Without `as_index=False` (or `.reset_index()`), `groupby` turns grouping keys into a MultiIndex that complicates downstream merges.

## Interview questions

1. **What is the difference between `groupby().agg()` and `groupby().transform()`?**
   `agg()` reduces each group to a single summary row, while `transform()` returns a Series of the exact same length as the original DataFrame, broadcasting each group's aggregate back to its rows (like a SQL window function).
2. **How do you prevent a `pd.merge()` from silently multiplying rows due to duplicate keys?**
   Pass `validate="many_to_one"` (or `"one_to_one"`), which raises a `MergeError` immediately if the right-hand lookup table contains duplicate keys.
3. **What is the difference between `pd.merge()` and `pd.concat()`?**
   `pd.merge()` joins tables horizontally on matching key columns (like SQL `JOIN`), while `pd.concat()` stacks DataFrames vertically or horizontally by index/columns (like SQL `UNION ALL`).
4. **How do `count()`, `size()`, and `nunique()` differ inside a Pandas `groupby`?**
   `size()` counts every row including `NaN`, `count()` counts non-null values per column, and `nunique()` counts distinct non-null values.
5. **Why does `groupby("col").sum()` sometimes drop rows with missing group keys?**
   Because `dropna=True` is the default in `groupby()`; pass `dropna=False` to keep `NaN` as its own group.
6. **What happens when both merged DataFrames share a non-key column name like `status`?**
   Pandas renames them `status_x` and `status_y` (customizable with `suffixes=("_order", "_user")`).

## References

- [Pandas User Guide: Group by: split-apply-combine](https://pandas.pydata.org/docs/user_guide/groupby.html)
- [Pandas User Guide: Merge, join, concatenate and compare](https://pandas.pydata.org/docs/user_guide/merging.html)
