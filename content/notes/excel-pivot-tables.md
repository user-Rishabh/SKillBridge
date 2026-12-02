---
topic_id: excel-pivot-tables
skill: Excel & Spreadsheets
title: Pivot Tables & Slicers
reference_links:
  - https://support.microsoft.com/en-us/office/create-a-pivottable-to-analyze-worksheet-data-a9a84538-bfe9-40a9-a8e9-f99134456576
  - https://support.microsoft.com/en-us/office/use-slicers-to-filter-data-249f966b-a9d5-4b0f-b31a-12651785d29d
---

## Overview

A **Pivot Table** is Excel's fastest interactive summarization engine, turning tens of thousands of raw transaction rows into grouped cross-tabulations without writing complex formulas. Combined with **Slicers** and **Timelines**, Pivot Tables power executive dashboards and ad-hoc exploratory analysis—and are a staple of analyst case rounds and spreadsheet tests.

## Key concepts

- **Four Pivot Table Areas**:
  - **Rows**: Categories shown along the vertical axis (e.g., `Region`, `Department`).
  - **Columns**: Categories spread horizontally across the top (e.g., `Quarter`).
  - **Values**: Numeric metrics aggregated via `Sum`, `Count`, `Average`, `Min`, `Max`, or **Show Values As** (`% of Grand Total`, `% of Column Total`, `Running Total`).
  - **Filters**: Report-level filters applied before rendering the table.
- **Excel Tables (`Ctrl + T`) as Source Data**:
  - Converting raw data into a structured Excel Table (`Ctrl + T`) before inserting a Pivot Table ensures that newly appended rows are included automatically on **Refresh (`Alt + F5`)**.
- **Grouping**:
  - Dates can be grouped into **Years, Quarters, and Months**; numeric fields (like `Age` or `Order Value`) can be grouped into fixed-width buckets.
- **Slicers & Timelines**:
  - **Slicers** are visual button filters for categorical fields; **Timelines** filter date fields by day, month, quarter, or year.
  - Via **Report Connections**, one Slicer can control multiple Pivot Tables and Pivot Charts simultaneously on a dashboard.
- **Calculated Fields**:
  - Custom formulas defined inside the Pivot Table (e.g., `Profit Margin = Profit / Revenue`) that evaluate on aggregated sums rather than row-by-row.

| Pivot Feature | Purpose | Common Pitfall |
| --- | --- | --- |
| Excel Table (`Ctrl + T`) source | Auto-expands range on refresh | Plain ranges miss new rows |
| `Value Field Settings` | Switch `Count` to `Sum` or `%` | Blanks/text force `Count` default |
| `Report Connections` | Link one Slicer to multiple Pivots | Different data caches block linking |
| `GETPIVOTDATA` | Pull specific Pivot cell safely | Breaks if field is hidden or filtered |

## Examples

### 1. Pivot Table aggregation and `% of Grand Total` in Python

```python
from collections import defaultdict

transactions = [
    {"region": "North", "quarter": "Q1", "revenue": 1200},
    {"region": "North", "quarter": "Q2", "revenue": 1800},
    {"region": "South", "quarter": "Q1", "revenue": 1500},
    {"region": "South", "quarter": "Q2", "revenue": 500},
]

# Filter equivalent to a Slicer on quarter == "Q1" or all quarters
pivot = defaultdict(lambda: defaultdict(int))
grand_total = 0
for row in transactions:
    pivot[row["region"]][row["quarter"]] += row["revenue"]
    grand_total += row["revenue"]

for region, quarters in sorted(pivot.items()):
    region_total = sum(quarters.values())
    pct = (region_total / grand_total) * 100
    print(f"{region}: Q1={quarters['Q1']}, Q2={quarters['Q2']}, Total={region_total} ({pct:.1f}%)")
print("Grand Total:", grand_total)
```

Expected output:

```text
North: Q1=1200, Q2=1800, Total=3000 (60.0%)
South: Q1=1500, Q2=500, Total=2000 (40.0%)
Grand Total: 5000
```

## Common mistakes

- **Blank cells or text in a numeric column**: If a `Revenue` column has even one blank cell or `"N/A"` string, Excel defaults the Pivot Value field to **Count** instead of **Sum**.
- **Forgetting to Refresh**: Pivot Tables read from an in-memory **Pivot Cache**; edits to source cells do not appear until you click **Refresh** (`Alt + F5`).
- **Using merged cells or blank header rows in source data**: Pivot Tables require a clean tabular layout—one header row, no merged cells, and no subtotals mixed into the raw data.
- **Wrong `Calculated Field` ratios**: A calculated field computes `SUM(Numerator) / SUM(Denominator)` correctly for weighted averages, whereas averaging a pre-computed row-level percentage column gives the wrong unweighted average.

## Interview questions

1. **Why did Excel default my Pivot Table Values field to `Count` instead of `Sum`?**
   The source column contains at least one blank cell or text value, so Excel treats it as non-numeric and defaults to `Count`.
2. **How do you make sure a Pivot Table picks up new rows added to the bottom of a dataset?**
   Format the source data as an Excel Table (`Ctrl + T`) before creating the Pivot Table, then refresh (`Alt + F5`).
3. **How can one Slicer filter three different Pivot Tables on a dashboard at the same time?**
   Build the Pivot Tables from the same data source/cache, then open **Slicer -> Report Connections** and check all three Pivot Tables.
4. **What is the difference between a Slicer and a Report Filter?**
   Both filter the Pivot Table, but a Slicer provides visual clickable buttons that show active and inactive filter states and can easily link across multiple Pivot Tables.
5. **When should you use a Pivot `Calculated Field` instead of a helper column in the raw table?**
   When computing ratios like `Profit Margin = SUM(Profit) / SUM(Revenue)`, because a Calculated Field aggregates first and divides second, whereas averaging a row-level margin column yields an unweighted average.
6. **What is `GETPIVOTDATA` and why does it appear when you reference a Pivot cell?**
   It is a formula Excel inserts automatically to retrieve a specific summarized value by field/item names rather than cell coordinates, ensuring the reference stays accurate if the Pivot layout shifts.

## References

- [Microsoft Support: Create a PivotTable to analyze worksheet data](https://support.microsoft.com/en-us/office/create-a-pivottable-to-analyze-worksheet-data-a9a84538-bfe9-40a9-a8e9-f99134456576)
- [Microsoft Support: Use slicers to filter data](https://support.microsoft.com/en-us/office/use-slicers-to-filter-data-249f966b-a9d5-4b0f-b31a-12651785d29d)
