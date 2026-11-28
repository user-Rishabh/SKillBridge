---
topic_id: sql-select-filtering
skill: SQL
title: SELECT, WHERE & Filtering
reference_links:
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://www.postgresql.org/docs/current/functions-comparison.html
---

## Overview

Almost every SQL question in a placement test begins by reading specific rows and columns from a table. Knowing how `SELECT` and `WHERE` interact—especially around `NULL` values, pattern matching, and operator precedence—prevents subtle bugs that fail hidden test cases.

## Key concepts

- **Column projection (`SELECT`)**: Pick only the columns you need rather than `SELECT *` to keep outputs clean and avoid breaking downstream queries if the table schema changes.
- **Row filtering (`WHERE`)**: Evaluates each row before grouping. Rows where the condition returns `FALSE` or `UNKNOWN` are excluded.
- **Three-valued logic (`NULL`)**: `NULL` represents a missing or unknown value, not zero or an empty string. Comparisons like `col = NULL` or `col != NULL` always return `UNKNOWN`; you must use `IS NULL` or `IS NOT NULL`.
- **Range & set operators**: `BETWEEN a AND b` is inclusive of both `a` and `b`. `IN (...)` checks membership against a list, while `NOT IN (...)` returns zero rows if the list contains a `NULL`.
- **Pattern matching (`LIKE` / `ILIKE`)**: `%` matches zero or more characters, and `_` matches exactly one character.
- **Precedence**: `AND` binds tighter than `OR`. Always wrap `OR` conditions in parentheses when mixing them with `AND`.

## Examples

### 1. Mixing `AND` and `OR` safely with parentheses

```sql
-- Find Engineering or Product students who scored at least 75
SELECT student_id, full_name, department, score
FROM candidates
WHERE (department = 'Engineering' OR department = 'Product')
  AND score >= 75
  AND withdrawn_at IS NULL;
```

Without parentheses around `department = 'Engineering' OR department = 'Product'`, `AND` would bind only to `'Product'`, accidentally returning all Engineering students regardless of score.

### 2. Pattern matching and range filtering

```sql
-- Orders placed in Q1 2026 from cities starting with 'Bang'
SELECT order_id, customer_city, total_amount, created_at
FROM orders
WHERE customer_city LIKE 'Bang%'
  AND created_at BETWEEN '2026-01-01' AND '2026-03-31';
```

`LIKE 'Bang%'` matches `'Bangalore'` or `'Bangaluru'`, and `BETWEEN` includes both start and end dates.

## Common mistakes

- Writing `WHERE bonus != 500` and expecting rows where `bonus IS NULL` to appear (they are filtered out unless you add `OR bonus IS NULL`).
- Using `WHERE col NOT IN (1, 2, NULL)` — this silently returns zero rows because `col != NULL` evaluates to `UNKNOWN`.
- Forgetting parentheses when combining `AND` and `OR`.
- Using `BETWEEN` on `TIMESTAMP` columns with date-only strings (`'2026-03-31'` is treated as `'2026-03-31 00:00:00'`, missing orders later that day).

## Interview questions

1. **Why does `SELECT * FROM users WHERE deleted_at != '2026-01-01'` exclude rows where `deleted_at` is `NULL`?**  
   Any comparison with `NULL` using `=` or `!=` yields `UNKNOWN`, and `WHERE` only keeps rows where the condition evaluates to `TRUE`. Use `IS NULL` explicitly.

2. **What is the difference between `IN` and `BETWEEN`?**  
   `IN` matches discrete values from a list (e.g., `status IN ('paid', 'shipped')`), whereas `BETWEEN` matches an inclusive continuous range (e.g., `price BETWEEN 100 AND 500`).

3. **What happens if a subquery inside `NOT IN (...)` returns even a single `NULL`?**  
   The entire `NOT IN` condition evaluates to `UNKNOWN` or `FALSE` for every row, returning an empty result set. Prefer `NOT EXISTS` or filter out `NULL`s inside the subquery.

4. **In `LIKE`, what is the difference between `%` and `_`?**  
   `%` matches any sequence of zero or more characters, while `_` matches exactly one single character.

5. **How do you make a `WHERE` filter case-insensitive in standard SQL vs PostgreSQL?**  
   In PostgreSQL you can use `ILIKE`; in standard SQL, normalize both sides with `LOWER(email) = 'user@example.com'`.

## References

- [PostgreSQL SELECT Documentation](https://www.postgresql.org/docs/current/sql-select.html)
- [PostgreSQL Comparison Functions & Operators](https://www.postgresql.org/docs/current/functions-comparison.html)
