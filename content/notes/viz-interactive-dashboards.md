---
topic_id: viz-interactive-dashboards
skill: Data Visualization (Power BI / Tableau)
title: Filters, Drill-Downs & Dashboard Layout
reference_links:
  - https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards-design-tips
  - https://help.tableau.com/current/pro/desktop/en-us/dashboards_best_practices.htm
---

## Overview

A dashboard is not a dump of 12 unrelated charts—it is an interactive decision tool. Interviewers and hiring managers evaluate dashboards on **visual hierarchy**, **thoughtful interactivity** (cross-filtering, drill-downs, and tooltips), and **query performance** so executives get answers in under five seconds.

## Key concepts

- **Visual Hierarchy (F-Pattern / Z-Pattern)**:
  - **Top Row**: 3–5 **KPI Cards** showing headline metrics (`Revenue`, `Orders`, `Margin %`, `Churn %`) with YoY/MoM variance.
  - **Middle Row**: Primary **Trend** (Line chart) and **Comparison** (Bar chart) answering *what changed* and *where*.
  - **Bottom / Detail Layer**: **Breakdown Table / Matrix** or **Drill-Through** page for row-level investigation.
- **Filter Scopes (Power BI & Tableau)**:
  - **Visual-level filter**: Affects a single chart (e.g., Top 5 Products).
  - **Page-level / Sheet filter**: Applies to all visuals on one tab.
  - **Report-level / Workbook filter**: Applies globally across all pages (e.g., `Status = "Active"`).
- **Interactivity Patterns**:
  - **Cross-Filtering vs Cross-Highlighting**: Clicking `"North"` in a bar chart can either **filter** other charts to North only or **highlight** North's share within total bars (usually cleaner to set **Filter** for bar/line charts).
  - **Drill-Down Hierarchies**: Clicking a year (`2026`) expands to `Q1–Q4` and then `Month`, keeping the initial view uncluttered.
  - **Drill-Through Pages & Tooltips**: Right-clicking a customer or region jumps to a dedicated detail page carrying that filter, or hovering reveals a mini tooltip chart.
- **Performance Hygiene**:
  - Limit each page to **4–6 visuals**, disable unnecessary **Edit Interactions** where cross-filtering confuses users, and avoid high-cardinality slicers (e.g., 50,000 individual `Order ID`s in a dropdown).

| Dashboard Element | Recommended Placement | Purpose |
| --- | --- | --- |
| Title & Date Range + Slicers | Top banner or left sidebar | Orient the viewer & slice context |
| 3–5 KPI Cards | Upper row | Instant executive health check |
| Trend & Driver Charts | Center canvas | Explain why KPIs moved |
| Detail Table / Drill-Through | Bottom or secondary page | Actionable operational follow-up |

## Examples

### 1. Simulating interactive cross-filtering and Top-N visual filtering in Python

```python
sales = [
    {"region": "North", "category": "Software", "revenue": 4200},
    {"region": "North", "category": "Services", "revenue": 1800},
    {"region": "South", "category": "Software", "revenue": 2500},
    {"region": "South", "category": "Hardware", "revenue": 3100},
    {"region": "West",  "category": "Hardware", "revenue": 1200},
]

def render_dashboard(data, region_filter=None, top_n=2):
    # Page-level / Slicer filter
    sliced = [r for r in data if region_filter is None or r["region"] == region_filter]
    total_kpi = sum(r["revenue"] for r in sliced)

    # Aggregate by category and apply Visual-level Top-N filter
    by_cat = {}
    for r in sliced:
        by_cat[r["category"]] = by_cat.get(r["category"], 0) + r["revenue"]
    top_cats = sorted(by_cat.items(), key=lambda x: x[1], reverse=True)[:top_n]
    return total_kpi, top_cats

print("All Regions:", render_dashboard(sales))
print("Clicked North:", render_dashboard(sales, region_filter="North"))
```

Expected output:

```text
All Regions: (12800, [('Software', 6700), ('Hardware', 4300)])
Clicked North: (6000, [('Software', 4200), ('Services', 1800)])
```

## Common mistakes

- **Overcrowding a single page with 10+ visuals**: Slows down rendering (each visual fires its own DAX/SQL query) and overwhelms readers.
- **Leaving default Cross-Highlighting on busy stacked charts**: Partial faded bars are hard to read; switching interactions to **Cross-Filter** is usually clearer.
- **Using inconsistent colors across charts**: Coloring `"Software"` blue in one chart and orange in another forces readers to re-learn the legend on every visual.
- **Putting raw IDs or unformatted decimals on KPI cards**: Display `$1.24M` instead of `$1243891.4721` so numbers are scannable in one second.

## Interview questions

1. **How do you structure the layout of an executive dashboard?**
   Follow a top-down visual hierarchy: global title and slicers at the top/left, 3–5 headline KPI cards across the top row, trend and driver charts in the middle, and detailed tables or drill-through pages at the bottom.
2. **What is the difference between Drill-Down and Drill-Through in Power BI?**
   **Drill-Down** steps deeper into a hierarchy within the *same* visual (e.g., `Year -> Quarter -> Month`), whereas **Drill-Through** navigates to a *separate* detail page pre-filtered to the clicked item.
3. **Why can putting 15 visuals on one Power BI page hurt performance?**
   Every visual on a page sends separate queries to the data model; keeping pages focused (4–6 visuals) dramatically improves load speed.
4. **What is the difference between Cross-Filtering and Cross-Highlighting?**
   **Cross-Filtering** removes non-matching data from other visuals, while **Cross-Highlighting** keeps the full baseline visible and highlights only the selected portion.
5. **How do you prevent a specific KPI card from changing when a user clicks a bar in another chart?**
   Use **Format -> Edit Interactions** in Power BI (or disable the Dashboard Filter Action in Tableau) and set the interaction on that KPI card to **None**.
6. **When should you use a Visual-level Top-N filter instead of showing all categories?**
   When a dimension has high cardinality (e.g., 200 SKUs), showing only the Top 5 or Top 10 keeps the chart readable and highlights the biggest drivers.

## References

- [Microsoft Learn: Tips for designing a great Power BI dashboard](https://learn.microsoft.com/en-us/power-bi/create-reports/service-dashboards-design-tips)
- [Tableau Help: Best Practices for Designing Effective Dashboards](https://help.tableau.com/current/pro/desktop/en-us/dashboards_best_practices.htm)
