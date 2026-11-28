---
topic_id: sql-aggregations-group-by
skill: SQL
title: Aggregations, GROUP BY & HAVING
reference_links:
  - https://www.postgresql.org/docs/current/tutorial-agg.html
  - https://www.postgresql.org/docs/current/functions-aggregate.html
---

## Overview

Reporting and business-metric questions—such as total revenue per category, active users per month, or departments with more than 5 employees—rely on aggregate functions, `GROUP BY`, and `HAVING`. Interviewers frequently test the difference between `WHERE` and `HAVING`, and how aggregates treat `NULL`.

## Key concepts

- **Core aggregates**: `COUNT(*)`, `COUNT(col)`, `SUM(col)`, `AVG(col)`, `MIN(col)`, and `MAX(col)`.
- **`NULL` behavior**: `COUNT(*)` counts all rows including `NULL`s. `COUNT(col)`, `SUM(col)`, and `AVG(col)` ignore `NULL`s completely. For example, `AVG(bonus)` averages only non-null bonuses, not all employees.
- **`GROUP BY` rule**: Every non-aggregated column in `SELECT` must appear in `GROUP BY` (otherwise the database doesn't know which value to show per group).
- **`WHERE` vs `HAVING`**:
  - `WHERE` filters individual rows **before** grouping.
  - `HAVING` filters entire groups **after** `GROUP BY` and aggregation.
- **Conditional aggregation**: Combining `SUM(CASE WHEN ... THEN 1 ELSE 0 END)` or `COUNT(CASE WHEN ... THEN 1 END)` lets you compute multiple filtered metrics in a single table scan.

## Examples

### 1. Filtering before and after grouping (`WHERE` + `HAVING`)

```sql
-- Find categories with at least 10 completed orders totaling over 50,000 in 2026
SELECT category,
       COUNT(*) AS order_count,
       SUM(amount) AS total_revenue
FROM orders
WHERE status = 'completed'
  AND order_date >= '2026-01-01'
GROUP BY category
HAVING COUNT(*) >= 10
   AND SUM(amount) > 50000
ORDER BY total_revenue DESC;
```

`WHERE` drops cancelled/old orders first so `GROUP BY` processes fewer rows; `HAVING` then keeps only categories meeting the volume and revenue thresholds.

### 2. Conditional aggregation in one pass

```sql
-- Conversion summary per acquisition channel
SELECT channel,
       COUNT(*) AS total_signups,
       SUM(CASE WHEN activated = TRUE THEN 1 ELSE 0 END) AS activated_users
FROM users
GROUP BY channel;
```

Using `CASE WHEN` inside `SUM` avoids writing two separate queries or self-joins.

## Common mistakes

- Putting an aggregate like `WHERE SUM(amount) > 1000` inside `WHERE` instead of `HAVING` (syntax error).
- Selecting a column that is neither inside an aggregate nor listed in `GROUP BY`.
- Assuming `AVG(rating)` divides by total rows when some ratings are `NULL` (it divides only by non-null rows; use `AVG(COALESCE(rating, 0))` if `NULL` should count as `0`).
- Using `HAVING` for row-level filters like `HAVING country = 'IN'` instead of `WHERE` (slower because it groups unneeded rows first).

## Interview questions

1. **What is the difference between `WHERE` and `HAVING`?**  
   `WHERE` filters rows before `GROUP BY` runs and cannot use aggregate functions. `HAVING` filters groups after `GROUP BY` and typically tests aggregate conditions.

2. **What is the difference between `COUNT(*)`, `COUNT(1)`, and `COUNT(col)`?**  
   `COUNT(*)` and `COUNT(1)` count every row in the group (including `NULL`s). `COUNT(col)` counts only rows where `col` is `NOT NULL`.

3. **If a column has values `[10, 20, NULL]`, what does `AVG(col)` return?**  
   `15`, because `AVG` ignores `NULL` and divides `30 / 2`.

4. **How do you find duplicate emails in a `users` table?**  
   `SELECT email, COUNT(*) FROM users GROUP BY email HAVING COUNT(*) > 1;`

5. **Can you use `GROUP BY` without any aggregate function in `SELECT`?**  
   Yes—`SELECT city FROM users GROUP BY city` returns unique cities, similar to `SELECT DISTINCT city`.

## References

- [PostgreSQL Aggregate Functions Tutorial](https://www.postgresql.org/docs/current/tutorial-agg.html)
- [PostgreSQL Aggregate Functions Reference](https://www.postgresql.org/docs/current/functions-aggregate.html)
