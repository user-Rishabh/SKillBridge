---
topic_id: excel-conditional-formulas
skill: Excel & Spreadsheets
title: SUMIFS, COUNTIFS & Logical Formulas
reference_links:
  - https://support.microsoft.com/en-us/office/sumifs-function-c9e748f5-7ea7-455d-9406-611cebce642b
  - https://support.microsoft.com/en-us/office/countifs-function-dda3dc6e-f74e-4aee-88bc-aa8c2a866842
  - https://support.microsoft.com/en-us/office/ifs-function-36329a26-37b2-467c-972b-4a39bd951d45
---

## Overview

Business KPIs—such as *"total revenue in North region during Q1 above ₹5,000"*—almost always depend on multiple conditions. Mastering **SUMIFS**, **COUNTIFS**, **AVERAGEIFS**, and logical functions (**IF**, **IFS**, **AND**, **OR**, **IFERROR**) lets you build dynamic summary models that update instantly when inputs change.

## Key concepts

- **Conditional Aggregations (`*IFS` vs `*IF`)**:
  - Always prefer `SUMIFS` / `COUNTIFS` / `AVERAGEIFS` even for a single condition so you can add more criteria later without rewriting the argument order.
  - **`SUMIFS` argument order**: `=SUMIFS(sum_range, criteria_range1, criteria1, [criteria_range2, criteria2], ...)` — notice `sum_range` comes **first** (unlike legacy `SUMIF`, where it comes last).
  - **Comparison operators & cell references**: Wrap operators in quotes and concatenate cell references with `&`, e.g. `">=" & E1` or `"<>" & "Cancelled"`.
  - **Wildcards**: `*` matches any sequence of characters (`"Pro*"`), `?` matches any single character.
- **Logical Branching (`IF`, `IFS`, `AND`, `OR`)**:
  - `=IF(condition, value_if_true, value_if_false)` handles binary decisions.
  - `=IFS(cond1, val1, cond2, val2, TRUE, default_val)` replaces deeply nested `IF` chains cleanly.
  - `AND(cond1, cond2)` returns `TRUE` only if all conditions hold; `OR(cond1, cond2)` returns `TRUE` if any holds.
- **Error Guarding (`IFERROR`)**:
  - `=IFERROR(A2/B2, 0)` catches `#DIV/0!`, `#N/A`, `#VALUE!`, and `#NAME?` and returns a clean fallback.

| Function | `sum_range` Position | Multiple Criteria | Typical Use Case |
| --- | --- | --- | --- |
| `SUMIF` | Last (optional) | No (1 only) | Legacy single-condition sum |
| `SUMIFS` | First (required) | Yes (up to 127) | Multi-filter KPI totals |
| `COUNTIFS` | N/A | Yes (up to 127) | Count orders matching rules |
| `IFS` | N/A | Evaluates in order | Tiered banding (`Gold`/`Silver`) |

## Examples

### 1. Multi-condition KPI formulas in Excel

```excel
=SUMIFS($D$2:$D$500, $B$2:$B$500, "North", $C$2:$C$500, ">=1000", $E$2:$E$500, "<>Cancelled")
=COUNTIFS($B$2:$B$500, "North", $A$2:$A$500, "2026-*")
=IFS(D2>=90, "A", D2>=75, "B", D2>=60, "C", TRUE, "Needs Review")
```

### 2. Simulating `SUMIFS`, `COUNTIFS`, and `IFS` tiering in Python

```python
orders = [
    {"region": "North", "amount": 1500, "status": "Paid"},
    {"region": "North", "amount": 800, "status": "Paid"},
    {"region": "North", "amount": 2200, "status": "Cancelled"},
    {"region": "South", "amount": 1900, "status": "Paid"},
]

north_paid_large = [
    o for o in orders
    if o["region"] == "North" and o["amount"] >= 1000 and o["status"] != "Cancelled"
]

sumifs_result = sum(o["amount"] for o in north_paid_large)
countifs_result = len(north_paid_large)

def tier_ifs(amount):
    if amount >= 2000:
        return "Platinum"
    if amount >= 1000:
        return "Gold"
    return "Standard"

print("SUMIFS:", sumifs_result)
print("COUNTIFS:", countifs_result)
print("Tiers:", [tier_ifs(o["amount"]) for o in orders])
```

Expected output:

```text
SUMIFS: 1500
COUNTIFS: 1
Tiers: ['Gold', 'Standard', 'Platinum', 'Gold']
```

## Common mistakes

- **Mismatched range sizes in `SUMIFS`/`COUNTIFS`**: Every `criteria_range` must have the exact same number of rows and columns as `sum_range`, or Excel returns `#VALUE!`.
- **Writing `">=E1"` instead of `">=" & E1`**: Inside quotes, `E1` is treated as the literal text `"E1"`, not the cell's value.
- **Confusing `SUMIF` and `SUMIFS` parameter order**: Putting `sum_range` at the end of `SUMIFS` causes `#VALUE!` or sums the wrong column.
- **Overusing `IFERROR` during debugging**: Wrapping every formula in `IFERROR(..., 0)` can hide real `#REF!` or `#NAME?` bugs caused by broken sheet references.

## Interview questions

1. **Why is `SUMIFS` preferred over `SUMIF` even when you only have one condition?**
   `SUMIFS` supports adding extra criteria later without changing the syntax, whereas `SUMIF` puts `sum_range` at the end instead of the beginning.
2. **How do you reference a cell inside a `COUNTIFS` comparison condition, such as greater than cell `G2`?**
   Concatenate the operator string with the cell reference: `">" & G2`.
3. **What causes `#VALUE!` in a `SUMIFS` formula when all cells contain valid numbers?**
   One of the `criteria_range` arguments has a different row count or column count than `sum_range`.
4. **How do `AND` / `OR` behave when used inside `SUMIFS`?**
   `SUMIFS` applies `AND` logic across all criteria pairs natively. For `OR` logic on the same column (e.g., `"North"` or `"East"`), add two `SUMIFS` or wrap `SUM(SUMIFS(..., {"North","East"}))`.
5. **What is the advantage of `IFS` over nested `IF` statements, and how do you write a fallback?**
   `IFS` avoids deeply nested parentheses by listing condition-result pairs sequentially; add `TRUE, default_value` as the final pair to handle all remaining cases.
6. **When is `IFERROR` risky in financial or operational models?**
   When it masks structural errors like `#REF!` or `#NAME?` as `0`, making broken formulas look like valid zero totals.

## References

- [Microsoft Support: SUMIFS function](https://support.microsoft.com/en-us/office/sumifs-function-c9e748f5-7ea7-455d-9406-611cebce642b)
- [Microsoft Support: COUNTIFS function](https://support.microsoft.com/en-us/office/countifs-function-dda3dc6e-f74e-4aee-88bc-aa8c2a866842)
- [Microsoft Support: IFS function](https://support.microsoft.com/en-us/office/ifs-function-36329a26-37b2-467c-972b-4a39bd951d45)
