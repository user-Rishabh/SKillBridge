---
topic_id: viz-chart-selection
skill: Data Visualization (Power BI / Tableau)
title: Choosing the Right Chart Type
reference_links:
  - https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-types-for-reports-and-q-and-a
  - https://help.tableau.com/current/pro/desktop/en-us/dataview_examples.htm
---

## Overview

Picking the wrong visual can hide a clear insight or mislead executives. In data analyst and BI interviews (Power BI / Tableau), interviewers frequently give a business question—like *"show monthly churn over two years"* or *"compare revenue across 18 product categories"*—and ask which chart type you would choose and why.

## Key concepts

- **Four Core Analytical Questions**:
  - **Comparison (Categorical)**: Use a **Bar Chart** (horizontal when category names are long or there are >8 categories) or **Clustered Column Chart** (few short categories).
  - **Trend Over Time**: Use a **Line Chart** or **Area Chart** (continuous time axis on the X-axis from left to right).
  - **Distribution (Spread & Outliers)**: Use a **Histogram** (binned frequency of one numeric variable) or **Box Plot** (median, quartiles, and outliers across groups).
  - **Relationship (Correlation)**: Use a **Scatter Plot** (two numeric variables, optionally sized by a third metric for a **Bubble Chart**).
- **Part-to-Whole Guidelines**:
  - Use a **Stacked Bar** or **Treemap** for 4–7 parts; reserve **Pie / Donut Charts** strictly for **2–4 categories** (e.g., `Mobile vs Desktop`). Beyond 5 slices, human eyes struggle to compare angles accurately.
- **High-Cardinality & KPI Cards**:
  - When showing exact lookup values or >15 categories, prefer a **Sorted Table / Matrix with Data Bars** or **Top-N Bar + "Other"**.
  - Use **KPI Cards** for single headline numbers (`Total Revenue`, `Conversion %`) paired with a trend indicator.

| Analytical Goal | Best Chart(s) | Avoid |
| --- | --- | --- |
| Compare 15 regions | Horizontal Bar (sorted) | Pie chart or 3D column |
| Monthly revenue trend | Line chart | Unsorted bar or pie chart |
| Age / salary spread | Histogram or Box plot | Line chart of raw rows |
| Ad spend vs Sales | Scatter plot | Dual pie charts |
| Two-part share (65% / 35%) | Donut / Stacked bar | 3D exploded pie |

## Examples

### 1. Recommending chart types and summarizing distribution stats in Python

```python
def recommend_chart(goal, num_categories=0, time_series=False, numeric_vars=1):
    if time_series:
        return "Line Chart (or Area Chart for cumulative volume)"
    if numeric_vars >= 2:
        return "Scatter Plot (add size encoding for Bubble Chart)"
    if goal == "distribution":
        return "Histogram or Box Plot"
    if goal == "part_to_whole":
        return "Donut Chart" if num_categories <= 3 else "Sorted Stacked Bar / Treemap"
    if num_categories > 7:
        return "Sorted Horizontal Bar Chart"
    return "Clustered Column Chart"

scenarios = [
    ("trend", 24, True, 1),
    ("comparison", 14, False, 1),
    ("relationship", 0, False, 2),
    ("part_to_whole", 2, False, 1),
    ("distribution", 0, False, 1),
]

for goal, cats, is_ts, nvars in scenarios:
    print(f"{goal} (cats={cats}, ts={is_ts}, vars={nvars}) -> {recommend_chart(goal, cats, is_ts, nvars)}")
```

Expected output:

```text
trend (cats=24, ts=True, vars=1) -> Line Chart (or Area Chart for cumulative volume)
comparison (cats=14, ts=False, vars=1) -> Sorted Horizontal Bar Chart
relationship (cats=0, ts=False, vars=2) -> Scatter Plot (add size encoding for Bubble Chart)
part_to_whole (cats=2, ts=False, vars=1) -> Donut Chart
distribution (cats=0, ts=False, vars=1) -> Histogram or Box Plot
```

## Common mistakes

- **Using Pie Charts for 8+ categories**: Thin slices look nearly identical and require cramped callout labels.
- **Using a Line Chart for unordered categories**: Drawing a line between `India -> Brazil -> Japan` implies continuity or progression where none exists; use a bar chart instead.
- **Starting Bar/Column axes above zero**: Truncating the baseline distorts bar length ratios and exaggerates minor differences.
- **Using 3D effects or Dual Axes carelessly**: 3D perspective warps proportions, and dual Y-axes with different scales can make unrelated lines appear to cross meaningfully.

## Interview questions

1. **Why is a horizontal bar chart usually better than a pie chart when comparing 10 product lines?**
   Human perception judges aligned bar lengths far more accurately than pie slice angles, and horizontal bars leave plenty of room for readable category labels.
2. **When should you use a Scatter Plot instead of a Bar Chart?**
   When examining the relationship, correlation, or clusters between two continuous numeric variables (such as `Marketing Spend` vs `Signups`).
3. **What is the difference between a Bar Chart and a Histogram?**
   A Bar Chart compares discrete categories with gaps between bars, whereas a Histogram bins a single continuous numeric variable into contiguous intervals to show its frequency distribution.
4. **Why should you avoid connecting discrete categories (like cities) with a Line Chart?**
   Lines visually imply continuity or a sequence over time; for unordered categories, a bar chart avoids implying false trends.
5. **When is a Pie or Donut chart actually acceptable?**
   Only when showing a simple part-to-whole split with 2–4 categories that sum to 100%, where exact precision is secondary to a quick share overview.
6. **How do you visualize a metric that has both high-level totals and skewed outliers across departments?**
   Use a **Box Plot** (to show median, IQR, and outliers cleanly without averages being pulled up) or a sorted bar chart paired with median annotations.

## References

- [Microsoft Learn: Visualization types in Power BI](https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-types-for-reports-and-q-and-a)
- [Tableau Help: Choose the Right Chart Type for Your Data](https://help.tableau.com/current/pro/desktop/en-us/dataview_examples.htm)
