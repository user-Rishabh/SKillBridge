---
topic_id: excel-lookups
skill: Excel & Spreadsheets
title: XLOOKUP, VLOOKUP & INDEX-MATCH
reference_links:
  - https://support.microsoft.com/en-us/office/xlookup-function-b7fd680e-6d10-43e6-84f9-88eae8bf5929
  - https://support.microsoft.com/en-us/office/vlookup-function-0bbc5f86-1e10-4a8a-819b-574a9881d18a
  - https://support.microsoft.com/en-us/office/index-function-a5dcf0dd-996d-40a4-a822-b56b061328bd
---

## Overview

Lookup functions are the backbone of spreadsheet data modeling—letting analysts join tables across worksheets without manual copy-pasting. In data analyst, business analyst, and operations placement interviews, you are routinely asked to compare **VLOOKUP**, **INDEX-MATCH**, and **XLOOKUP**, explain why hard-coded column numbers break reports, and handle missing keys cleanly.

## Key concepts

- **VLOOKUP (`=VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])`)**:
  - Searches **only the leftmost column** of `table_array` and returns a value from `col_index_num` columns to the right.
  - Always pass `FALSE` (or `0`) for an **exact match**; omitting the fourth argument defaults to `TRUE` (approximate match), which silently returns wrong rows on unsorted data.
  - **Limitation**: Cannot look up to the left, and inserting a column inside `table_array` shifts positions while `col_index_num` stays hard-coded.
- **INDEX-MATCH (`=INDEX(return_range, MATCH(lookup_value, lookup_range, 0))`)**:
  - `MATCH(..., 0)` returns the 1-based row position of the exact match in `lookup_range`.
  - `INDEX(return_range, row_num)` fetches the value at that position from `return_range`.
  - Works **left or right**, survives column insertions, and supports two-way (row + column) lookups.
- **XLOOKUP (`=XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])`)**:
  - Modern replacement in Excel 365 / 2021+ that separates `lookup_array` and `return_array`, defaults to **exact match**, supports built-in `if_not_found` fallback (no `IFERROR` wrapper needed), and can search bottom-to-top (`search_mode = -1`).

| Feature | VLOOKUP | INDEX-MATCH | XLOOKUP |
| --- | --- | --- | --- |
| Default match mode | Approximate (`TRUE`) | Explicit (`0` for exact) | Exact (`0`) |
| Leftward lookup | No | Yes | Yes |
| Safe on column insert | No (static index) | Yes | Yes |
| Built-in not-found fallback | No (needs `IFERROR`) | No (needs `IFERROR`) | Yes (`if_not_found`) |

## Examples

### 1. Comparing Excel formulas for joining an Employees table

```excel
=VLOOKUP(A2, Employees!$A$2:$D$100, 3, FALSE)
=INDEX(Employees!$C$2:$C$100, MATCH(A2, Employees!$A$2:$A$100, 0))
=XLOOKUP(A2, Employees!$A$2:$A$100, Employees!$C$2:$C$100, "Not Found")
```

### 2. Simulating exact-match, leftward, and reverse lookup in Python

```python
employees = [
    {"emp_id": "E101", "name": "Asha", "dept": "Analytics", "salary": 75000},
    {"emp_id": "E102", "name": "Ravi", "dept": "Engineering", "salary": 92000},
    {"emp_id": "E103", "name": "Meera", "dept": "Analytics", "salary": 81000},
]

def xlookup(value, lookup_col, return_col, rows, if_not_found="N/A", search_reverse=False):
    seq = reversed(rows) if search_reverse else rows
    for row in seq:
        if row[lookup_col] == value:
            return row[return_col]
    return if_not_found

# Leftward lookup: find emp_id from name (impossible in plain VLOOKUP)
print("Leftward:", xlookup("Ravi", "name", "emp_id", employees))
# Missing key with fallback
print("Missing:", xlookup("E999", "emp_id", "dept", employees, if_not_found="Unassigned"))
# Reverse search: last employee in Analytics
print("Last Analytics:", xlookup("Analytics", "dept", "name", employees, search_reverse=True))
```

Expected output:

```text
Leftward: E102
Missing: Unassigned
Last Analytics: Meera
```

## Common mistakes

- **Omitting `FALSE` / `0` in `VLOOKUP`**: Leaving the 4th argument blank defaults to approximate match, which returns incorrect values on unsorted IDs or text keys.
- **Forgetting absolute references (`$A$2:$D$100`)**: Dragging a lookup formula down without `$` locks shifts the table range (`A3:D101`, `A4:D102`), causing `#N/A` errors on lower rows.
- **Data type mismatches**: Looking up numeric `"101"` stored as text against numeric `101` fails with `#N/A` until both columns are normalized (e.g., `VALUE()` or Text to Columns).
- **Duplicate keys**: All standard lookups return only the **first** match (unless `search_mode = -1` in `XLOOKUP`); use `FILTER()` or Pivot Tables when multiple rows must be aggregated.

## Interview questions

1. **Why is `INDEX-MATCH` generally preferred over `VLOOKUP` in legacy Excel workbooks?**
   `INDEX-MATCH` can look up values to the left of the return column, does not break when columns are inserted or deleted, and avoids scanning unnecessary intermediate columns.
2. **What is the default match behavior of `VLOOKUP` vs `XLOOKUP`?**
   `VLOOKUP` defaults to approximate match (`TRUE`), whereas `XLOOKUP` defaults to exact match (`0`), preventing silent wrong matches on unsorted tables.
3. **Why does dragging a `VLOOKUP` formula down often cause `#N/A` errors halfway down a column?**
   Because `table_array` was entered as a relative reference (`A2:D50`) instead of an absolute reference (`$A$2:$D$50`), so the lookup table shifts downward with each row.
4. **How do you perform a two-way (row and column) lookup dynamically?**
   Nest two `MATCH` calls inside `INDEX`: `=INDEX(data_range, MATCH(row_key, row_headers, 0), MATCH(col_key, col_headers, 0))`.
5. **How do you handle missing lookup keys cleanly without showing `#N/A` in a dashboard?**
   Use the built-in 4th argument of `XLOOKUP` (`if_not_found`), or wrap `VLOOKUP`/`INDEX-MATCH` in `IFERROR(..., "Not Found")`.
6. **What causes `#N/A` even when the key visibly exists in both sheets?**
   Leading/trailing spaces (fix with `TRIM`) or number-stored-as-text mismatches between the lookup value and the lookup column.

## References

- [Microsoft Support: XLOOKUP function](https://support.microsoft.com/en-us/office/xlookup-function-b7fd680e-6d10-43e6-84f9-88eae8bf5929)
- [Microsoft Support: VLOOKUP function](https://support.microsoft.com/en-us/office/vlookup-function-0bbc5f86-1e10-4a8a-819b-574a9881d18a)
- [Microsoft Support: INDEX function](https://support.microsoft.com/en-us/office/index-function-a5dcf0dd-996d-40a4-a822-b56b061328bd)
