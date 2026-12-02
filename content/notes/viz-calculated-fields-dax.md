---
topic_id: viz-calculated-fields-dax
skill: Data Visualization (Power BI / Tableau)
title: Calculated Fields & Basic DAX Measures
reference_links:
  - https://learn.microsoft.com/en-us/dax/dax-overview
  - https://learn.microsoft.com/en-us/dax/calculate-function-dax
  - https://help.tableau.com/current/pro/desktop/en-us/calculations_calculatedfields_create.htm
---

## Overview

Raw columns rarely give stakeholders the exact KPIs they need—executives want **Profit Margin %**, **Year-over-Year (YoY) Growth**, **Conversion Rate**, and **Running Totals**. In Power BI (**DAX**) and Tableau (**Calculated Fields / LODs**), understanding **Calculated Columns vs Measures** and **Filter Context** is one of the most heavily tested BI interview topics.

## Key concepts

- **Calculated Column vs Measure (Power BI / DAX)**:
  - **Calculated Column**: Evaluated **row-by-row** at data refresh time, stored in memory, and used on axes/slicers (e.g., `Price Band = IF([Price] > 100, "High", "Low")`).
  - **Measure**: Evaluated **dynamically at query time** based on the current **Filter Context** (slicers, rows, columns), never stored per row, and used for KPIs and ratios (`Margin % = DIVIDE(SUM(Sales[Profit]), SUM(Sales[Revenue]))`).
- **Why Ratios Must Be Measures**:
  - `SUM(Profit) / SUM(Revenue)` computes the true weighted margin for whatever slice is selected. Averaging a row-level `Margin %` column produces the wrong unweighted average.
- **Core DAX Patterns**:
  - `DIVIDE(numerator, denominator, [alternate_result])`: Safe division that handles zero denominators cleanly without `IFERROR`.
  - `CALCULATE(expression, filter1, ...)`: The most important DAX function—modifies the current **Filter Context** (e.g., overriding year or region filters).
  - **Time Intelligence**: `SAMEPERIODLASTYEAR(Dim_Date[Date])` or `DATEADD(..., -1, YEAR)` for YoY comparisons, and `TOTALYTD(...)` for year-to-date totals.
- **Tableau Calculated Fields & LODs**:
  - Aggregate calculations (`SUM([Profit]) / SUM([Sales])`) work just like DAX measures.
  - **Level of Detail (LOD)** expressions (`{ FIXED [Customer ID] : MIN([Order Date]) }`) compute metrics at a chosen granularity regardless of the chart's dimensions (ideal for cohort analysis).

| Concept | Calculated Column | Measure |
| --- | --- | --- |
| Evaluation time | Refresh time (row context) | Query time (filter context) |
| Memory usage | Increases model size | Minimal (computed on demand) |
| Where used | Slicers, Axis, Legend | Values / KPI Cards |
| Ratio accuracy | Wrong if averaged | Always accurate (`SUM/SUM`) |

## Examples

### 1. Example DAX Measures and Tableau Calculations

```sql
-- Power BI DAX Measures (reference syntax)
/*
Total Revenue = SUM(Fact_Sales[Revenue])
Margin % = DIVIDE(SUM(Fact_Sales[Profit]), [Total Revenue], 0)
Revenue PY = CALCULATE([Total Revenue], SAMEPERIODLASTYEAR(Dim_Date[Date]))
YoY Growth % = DIVIDE([Total Revenue] - [Revenue PY], [Revenue PY])
*/
```

### 2. Demonstrating Measure (`SUM/SUM`) vs Row-Average Trap and YoY Growth in Python

```python
orders = [
    {"year": 2025, "revenue": 1000, "profit": 100},  # 10% margin
    {"year": 2025, "revenue": 100, "profit": 50},    # 50% margin
    {"year": 2026, "revenue": 1320, "profit": 264},  # 20% margin
]

rev_2025 = sum(o["revenue"] for o in orders if o["year"] == 2025)
prof_2025 = sum(o["profit"] for o in orders if o["year"] == 2025)
rev_2026 = sum(o["revenue"] for o in orders if o["year"] == 2026)

# Correct Measure: SUM(Profit) / SUM(Revenue)
true_margin_2025 = prof_2025 / rev_2025
# Wrong Column Average: average of row-level margins
row_margins_2025 = [o["profit"] / o["revenue"] for o in orders if o["year"] == 2025]
wrong_avg_margin = sum(row_margins_2025) / len(row_margins_2025)

yoy_growth = (rev_2026 - rev_2025) / rev_2025

print(f"2025 True Weighted Margin: {true_margin_2025:.2%}")
print(f"2025 Wrong Row-Avg Margin: {wrong_avg_margin:.2%}")
print(f"2026 YoY Revenue Growth:   {yoy_growth:.2%}")
```

Expected output:

```text
2025 True Weighted Margin: 13.64%
2025 Wrong Row-Avg Margin: 30.00%
2026 YoY Revenue Growth:   20.00%
```

## Common mistakes

- **Building KPIs as Calculated Columns instead of Measures**: Creating a row-level `Margin %` column and dragging it into a visual with `Average` yields skewed results (30% instead of 13.64% above).
- **Using `/` instead of `DIVIDE()` in DAX**: Direct division throws `Infinity` or errors when a filtered slice has zero revenue.
- **Using `CALCULATE` without a dedicated `Dim_Date` table**: Time-intelligence functions like `SAMEPERIODLASTYEAR` fail or return blanks if the date column has missing days.
- **Ignoring Filter Context in `ALL()` vs `ALLSELECTED()`**: Using `ALL(Table)` removes even page/slicer filters (giving % of entire dataset), whereas `ALLSELECTED()` respects active slicers (giving % of visible total).

## Interview questions

1. **What is the key difference between a Calculated Column and a Measure in Power BI?**
   A Calculated Column is computed row-by-row during refresh and stored in RAM, whereas a Measure is computed dynamically at query time using the active Filter Context.
2. **Why should `Profit Margin %` always be written as a Measure (`DIVIDE(SUM(Profit), SUM(Sales))`) rather than a Calculated Column?**
   Because aggregating a row-level percentage column by summing or averaging produces mathematically wrong unweighted ratios; a Measure sums numerator and denominator first.
3. **What does `CALCULATE()` do in DAX?**
   It evaluates an expression in a modified Filter Context—allowing you to add, replace, or remove filters (such as computing `All Regions` sales or `Prior Year` sales).
4. **Why is `DIVIDE(a, b, 0)` preferred over `a / b` in DAX?**
   `DIVIDE` safely handles division by zero without throwing errors or `Infinity`, returning `BLANK()` or the specified alternate result (`0`) instead.
5. **In Tableau, what is a `FIXED` Level of Detail (LOD) expression used for?**
   It computes an aggregation at an explicit dimension granularity (e.g., `{ FIXED [Customer] : MIN([Order Date]) }` for first purchase date) independent of the dimensions shown in the view.
6. **What is the difference between `ALL()` and `ALLSELECTED()` when calculating `% of Total`?**
   `ALL()` ignores all filters including external slicers, while `ALLSELECTED()` clears only the visual's inner grouping so percentages sum to 100% for the currently sliced data.

## References

- [Microsoft Learn: DAX overview](https://learn.microsoft.com/en-us/dax/dax-overview)
- [Microsoft Learn: CALCULATE function (DAX)](https://learn.microsoft.com/en-us/dax/calculate-function-dax)
- [Tableau Help: Create a Calculated Field](https://help.tableau.com/current/pro/desktop/en-us/calculations_calculatedfields_create.htm)
