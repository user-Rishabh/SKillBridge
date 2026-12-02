---
topic_id: py-pandas-cleaning
skill: Python (Pandas & NumPy)
title: Handling Missing Values & Duplicates
reference_links:
  - https://pandas.pydata.org/docs/user_guide/missing_data.html
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.drop_duplicates.html
---

## Overview

Real-world datasets almost always arrive with missing values (`NaN`, `None`, `NaT`), duplicate rows, and wrong column types (such as dates or prices stored as `object` strings). Clean preprocessing before analysis prevents skewed averages, broken joins, and silent model errors.

## Key concepts

- **Detecting Missing Values**:
  - `df.isna().sum()` counts nulls per column; `df.isna().mean() * 100` shows missing percentage.
- **Dropping vs Imputing**:
  - **Drop (`df.dropna(subset=["user_id"])`)**: Use when key identifiers are missing or when `< 5%` of rows are affected randomly.
  - **Impute (`df.fillna(...)`)**: Fill numeric columns with **median** (robust to outliers) or **mean** (symmetric data), categorical columns with **mode** or `"Unknown"`, and time series with `ffill()` (forward-fill) carefully.
- **Deduplication**:
  - `df.duplicated(subset=["order_id"]).sum()` counts duplicate keys.
  - `df.drop_duplicates(subset=["order_id"], keep="first")` removes duplicates (use `keep="last"` after sorting by `updated_at` to keep the latest record).
- **Fixing Data Types (`dtypes`)**:
  - `pd.to_numeric(df["price"], errors="coerce")` converts strings like `"$45"` or `"N/A"` safely into floats (turning unparseable strings into `NaN`).
  - `pd.to_datetime(df["created_at"], errors="coerce")` parses date strings into `datetime64`.
  - `.str.strip().str.lower()` standardizes messy string categories before grouping.

| Task | Pandas Method | Key Option |
| --- | --- | --- |
| Count nulls per column | `df.isna().sum()` | Combine with `.sort_values(ascending=False)` |
| Drop rows missing key | `df.dropna(subset=[...])` | Avoid dropping entire dataset via `dropna()` |
| Impute numeric nulls | `df["col"].fillna(df["col"].median())` | Median resists outliers |
| Keep latest duplicate | `df.sort_values("ts").drop_duplicates("id", keep="last")` | Sort before deduplicating |
| Safe type conversion | `pd.to_numeric(s, errors="coerce")` | Turns bad strings into `NaN` |

## Examples

### 1. Standard Pandas cleaning pipeline

<!-- norun -->
```python
import pandas as pd

df["email"] = df["email"].str.strip().str.lower()
df["revenue"] = pd.to_numeric(df["revenue"], errors="coerce")
df["revenue"] = df["revenue"].fillna(df["revenue"].median())
df = df.sort_values("updated_at").drop_duplicates(subset=["email"], keep="last")
```

### 2. Median imputation, safe numeric coercion, and latest-wins deduplication in Python

```python
from statistics import median

raw = [
    {"id": 1, "email": " Asha@Mail.com ", "rev": "100", "ts": 1},
    {"id": 2, "email": "ravi@mail.com",   "rev": "N/A", "ts": 1},
    {"id": 3, "email": "asha@mail.com",   "rev": "250", "ts": 2},
    {"id": 4, "email": "meera@mail.com",  "rev": "900", "ts": 1},
]

# 1. Coerce revenue to float or None
for r in raw:
    r["email"] = r["email"].strip().lower()
    try:
        r["rev"] = float(r["rev"])
    except ValueError:
        r["rev"] = None

# 2. Impute missing revenue with median of valid values
valid_revs = [r["rev"] for r in raw if r["rev"] is not None]
med_rev = median(valid_revs)
for r in raw:
    if r["rev"] is None:
        r["rev"] = med_rev

# 3. Keep latest record per email (like sort + drop_duplicates keep="last")
latest = {}
for r in sorted(raw, key=lambda x: x["ts"]):
    latest[r["email"]] = r

for email, rec in sorted(latest.items()):
    print(rec)
```

Expected output:

```text
{'id': 3, 'email': 'asha@mail.com', 'rev': 250.0, 'ts': 2}
{'id': 4, 'email': 'meera@mail.com', 'rev': 900.0, 'ts': 1}
{'id': 2, 'email': 'ravi@mail.com', 'rev': 250.0, 'ts': 1}
```

## Common mistakes

- **Calling `df.dropna()` with no arguments**: Drops any row that has a null in *any* column—often wiping out 60%+ of a wide table unnecessarily. Use `subset=[...]` instead.
- **Imputing skewed numeric data with the mean**: A few extreme outliers inflate the mean; prefer `median()` for income, prices, or session durations.
- **Comparing `NaN == NaN` in Python/Pandas**: In IEEE 754 floating-point, `NaN == NaN` evaluates to `False`. Always check nulls using `.isna()` or `.notna()`.
- **Using `drop_duplicates()` without sorting first**: When `keep="first"` or `keep="last"` is used on an unsorted DataFrame, which version of a duplicate record survives is arbitrary.

## Interview questions

1. **When should you impute missing values with the median instead of the mean?**
   When the numeric distribution is skewed or contains extreme outliers (such as salaries or order values), because the median is resistant to outliers while the mean gets pulled toward them.
2. **Why does `df[df["col"] == None]` or `np.nan == np.nan` fail to find missing values?**
   Because `NaN` is never equal to itself (`NaN != NaN` is `True`). Always use `df["col"].isna()` or `pd.isna()`.
3. **What does `errors="coerce"` do in `pd.to_numeric()` and `pd.to_datetime()`?**
   Instead of raising an exception on invalid strings like `"N/A"` or `"unknown"`, it converts unparseable entries into `NaN` or `NaT` so the rest of the column converts cleanly.
4. **How do you keep only the most recent row when deduplicating by `customer_id`?**
   Sort by the timestamp column ascending first, then drop duplicates keeping the last row: `df.sort_values("updated_at").drop_duplicates(subset=["customer_id"], keep="last")`.
5. **What is the risk of forward-filling (`ffill()`) missing values across an entire DataFrame?**
   If rows belong to different entities (e.g., different stocks or users), `ffill()` can leak the last value of one entity into the first missing row of the next entity unless you group first (`df.groupby("user_id").ffill()`).
6. **When is it better to create an `"Unknown"` category or missing-indicator flag rather than imputing?**
   When missingness itself carries signal (e.g., a user skipped an optional income field or a sensor went offline).

## References

- [Pandas User Guide: Working with missing data](https://pandas.pydata.org/docs/user_guide/missing_data.html)
- [Pandas API Reference: drop_duplicates](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.drop_duplicates.html)
