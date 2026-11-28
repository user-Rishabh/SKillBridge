---
topic_id: sql-window-functions
skill: SQL
title: Window Functions (ROW_NUMBER, RANK, LAG)
reference_links:
  - https://www.postgresql.org/docs/current/tutorial-window.html
  - https://www.postgresql.org/docs/current/functions-window.html
---

## Overview

Window functions are the favorite differentiator in Data Analyst and SDE SQL rounds. Unlike `GROUP BY`, which collapses rows into one row per group, a window function computes a value across a "window" of related rows while keeping every individual row intact.

## Key concepts

- **Syntax**: `FUNC() OVER (PARTITION BY group_col ORDER BY sort_col)`.
  - `PARTITION BY`: Splits rows into independent buckets (like `GROUP BY`, without collapsing rows). Omit it to treat the whole result set as one window.
  - `ORDER BY`: Defines row ordering inside each partition (required for ranking and running totals).
- **Ranking functions**:
  - `ROW_NUMBER()`: Always assigns `1, 2, 3, 4` even on ties.
  - `RANK()`: Leaves gaps on ties (`1, 1, 3, 4`).
  - `DENSE_RANK()`: No gaps on ties (`1, 1, 2, 3`).
- **Value / offset functions**:
  - `LAG(col, 1)`: Reads `col` from the previous row in the partition (great for day-over-day or month-over-month deltas).
  - `LEAD(col, 1)`: Reads `col` from the next row in the partition.
- **Aggregate windows**: `SUM(amount) OVER (PARTITION BY user_id ORDER BY created_at)` produces a running cumulative sum per user.
- **Filtering window results**: Window functions run **after** `WHERE`, `GROUP BY`, and `HAVING`, so you cannot put `ROW_NUMBER()` in `WHERE`. Wrap the query in a CTE or subquery first.

## Examples

### 1. Top 2 earners per department (`DENSE_RANK`)

```sql
WITH ranked_salaries AS (
  SELECT emp_id,
         name,
         department,
         salary,
         DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk
  FROM employees
)
SELECT emp_id, name, department, salary
FROM ranked_salaries
WHERE rnk <= 2;
```

Wrapping the window function in a CTE lets you filter `WHERE rnk <= 2` cleanly, and `DENSE_RANK` keeps all ties for top 2.

### 2. Month-over-month revenue growth (`LAG`)

```sql
SELECT month,
       revenue,
       LAG(revenue, 1) OVER (ORDER BY month) AS prev_month_revenue,
       revenue - LAG(revenue, 1) OVER (ORDER BY month) AS mom_change
FROM monthly_sales;
```

For the first row, `LAG` returns `NULL` (or a default third argument like `LAG(revenue, 1, 0)`).

## Common mistakes

- Writing `WHERE ROW_NUMBER() OVER (...) = 1` directly in `WHERE` (throws a syntax error; must use a CTE/subquery).
- Using `ROW_NUMBER()` when the prompt asks for "top 3 salaries including ties" (use `DENSE_RANK()` instead).
- Forgetting `PARTITION BY` and accidentally ranking across the entire table instead of per category/department.
- Confusing default frame behavior when `ORDER BY` is included in `SUM() OVER (ORDER BY ...)`: by default it uses `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which groups ties together unless you specify `ROWS BETWEEN`.

## Interview questions

1. **What is the difference between `ROW_NUMBER()`, `RANK()`, and `DENSE_RANK()` for values `[100, 100, 90]`?**  
   `ROW_NUMBER()` gives `1, 2, 3`; `RANK()` gives `1, 1, 3`; `DENSE_RANK()` gives `1, 1, 2`.

2. **How is a window function different from `GROUP BY`?**  
   `GROUP BY` collapses multiple rows into one summary row per group. A window function preserves every original row and appends the calculated metric alongside it.

3. **Why can't you filter a window function inside `WHERE` or `HAVING`?**  
   In SQL execution order, window functions are evaluated during `SELECT`, after `WHERE`, `GROUP BY`, and `HAVING`. You must wrap the query in a CTE or subquery to filter on the window output.

4. **How do you compute a 7-day rolling average in SQL?**  
   `AVG(sales) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`.

5. **What does `LAG(col, 1, 0)` do?**  
   It returns `col` from the previous row in the partition, or `0` if there is no previous row (first row of the partition).

## References

- [PostgreSQL Window Functions Tutorial](https://www.postgresql.org/docs/current/tutorial-window.html)
- [PostgreSQL Window Functions Reference](https://www.postgresql.org/docs/current/functions-window.html)
