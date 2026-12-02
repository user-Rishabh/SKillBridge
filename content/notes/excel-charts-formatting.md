---
topic_id: excel-charts-formatting
skill: Excel & Spreadsheets
title: Conditional Formatting & Quick Charts
reference_links:
  - https://support.microsoft.com/en-us/office/use-conditional-formatting-to-highlight-information-in-excel-fed60dfa-1d3f-4e13-9ecb-f1951ff89d7f
  - https://support.microsoft.com/en-us/office/create-a-chart-from-start-to-finish-0baf399e-dd61-4e18-8a73-b3fd5d5680c2
---

## Overview

Stakeholders rarely read 500 rows of raw numbers—they scan for outliers, missed targets, and directional trends. **Conditional Formatting** turns tables into visual heatmaps and alert flags, while **Quick Charts** (Bar, Line, Combo, and Sparklines) communicate trends directly inside Excel deliverables.

## Key concepts

- **Conditional Formatting Rules**:
  - **Highlight Cells Rules**: Flag thresholds (`< 0` in red, `> Target` in green) or duplicate values (`Duplicate Values`).
  - **Data Bars & Color Scales**: Render inline progress bars or 2-/3-color heatmaps inside cells so magnitudes are scannable at a glance.
  - **Formula-Based Rules (`Use a formula to determine which cells to format`)**: Highlight an **entire row** when a status column equals `"Delayed"` using a mixed reference like `=$E2="Delayed"` (lock column `$E`, leave row `2` relative).
- **Choosing the Right Excel Chart**:
  - **Column / Bar Chart**: Compare discrete categories (use **Horizontal Bar** when category labels are long).
  - **Line Chart**: Show continuous trends over time (`Month`, `Quarter`).
  - **Combo Chart (Clustered Column + Line on Secondary Axis)**: Plot two metrics with different scales together (e.g., `Revenue ₹` as bars and `Margin %` as a line).
  - **Sparklines (`Insert -> Sparklines`)**: Tiny single-cell trendlines placed beside KPI rows.
- **Formatting Hygiene**:
  - Start bar/column value axes at **0** so bar lengths are not visually exaggerated; use descriptive titles, data labels where helpful, and remove chart junk (3D effects, heavy gridlines).

| Visual Tool | Best Used For | Key Configuration Detail |
| --- | --- | --- |
| Color Scale / Data Bars | Scanning numeric distribution | Pick diverging scale for +/- variance |
| Formula Rule (`=$E2="Late"`) | Highlighting entire rows | Lock column (`$E`), unlock row (`2`) |
| Combo Chart | Dual-scale metrics (`₹` vs `%`) | Enable **Secondary Axis** for `%` |
| Sparklines | Row-level micro-trends | Group sparklines for shared min/max |

## Examples

### 1. Row-level alert logic and anomaly detection in Python

```python
kpis = [
    {"sku": "SKU-101", "target": 1000, "actual": 1150, "status": "On Track"},
    {"sku": "SKU-102", "target": 1000, "actual": 620, "status": "Delayed"},
    {"sku": "SKU-103", "target": 800, "actual": 790, "status": "At Risk"},
]

def format_rule(row):
    variance_pct = ((row["actual"] - row["target"]) / row["target"]) * 100
    if row["status"] == "Delayed" or variance_pct <= -20:
        badge = "RED_ALERT"
    elif variance_pct < 0:
        badge = "AMBER_WARN"
    else:
        badge = "GREEN_OK"
    return f"{row['sku']}: actual={row['actual']} ({variance_pct:+.1f}%) -> [{badge}]"

for r in kpis:
    print(format_rule(r))
```

Expected output:

```text
SKU-101: actual=1150 (+15.0%) -> [GREEN_OK]
SKU-102: actual=620 (-38.0%) -> [RED_ALERT]
SKU-103: actual=790 (-1.2%) -> [AMBER_WARN]
```

## Common mistakes

- **Using `=$E$2="Delayed"` instead of `=$E2="Delayed"` in row formatting**: Locking both column and row makes every row follow cell `E2` instead of checking its own row.
- **Truncating a Bar/Column chart Y-axis above zero**: Starting a bar chart at `90` instead of `0` makes a `95` vs `92` difference look twice as large.
- **Using a 3D Pie chart for 10+ categories**: Pie slices become unreadable and 3D perspective distorts angles; switch to a sorted horizontal bar chart.
- **Forgetting a Secondary Axis on Combo Charts**: Plotting `Revenue (500,000)` and `Growth % (0.12)` on the same axis flattens the percentage line to zero.

## Interview questions

1. **How do you highlight an entire row in Excel based on the value of a single status cell in column E?**
   Select the data rows (starting from row 2), create a formula-based Conditional Formatting rule `=$E2="Delayed"`, locking column `$E` while keeping row `2` relative.
2. **When should you use a Combo Chart with a Secondary Axis?**
   When displaying two related metrics with vastly different units or scales on the same chart, such as `Sales Volume` (bars) and `Profit Margin %` (line).
3. **Why should bar and column charts almost always start their value axis at 0?**
   Because readers judge bar charts by length; a non-zero baseline exaggerates small differences and misleads stakeholders.
4. **What are Sparklines, and when are they better than full-size charts?**
   Sparklines are mini charts embedded inside a single cell; they are ideal for showing row-by-row trends across dozens of products or regions in a compact KPI table.
5. **How do you highlight duplicate IDs in a column without writing a formula?**
   Select the column, open **Home -> Conditional Formatting -> Highlight Cells Rules -> Duplicate Values**.
6. **How do you control priority when two Conditional Formatting rules apply to the same cells?**
   Open **Manage Rules**, reorder the rules top-to-bottom, and check **Stop If True** on the higher-priority rule if needed.

## References

- [Microsoft Support: Use conditional formatting to highlight information in Excel](https://support.microsoft.com/en-us/office/use-conditional-formatting-to-highlight-information-in-excel-fed60dfa-1d3f-4e13-9ecb-f1951ff89d7f)
- [Microsoft Support: Create a chart from start to finish](https://support.microsoft.com/en-us/office/create-a-chart-from-start-to-finish-0baf399e-dd61-4e18-8a73-b3fd5d5680c2)
