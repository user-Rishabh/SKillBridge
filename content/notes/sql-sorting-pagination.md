---
topic_id: sql-sorting-pagination
skill: SQL
title: ORDER BY, DISTINCT & LIMIT
reference_links:
  - https://www.postgresql.org/docs/current/queries-order.html
  - https://www.postgresql.org/docs/current/queries-limit.html
---

## Overview

Sorting, deduplicating, and slicing top-N rows are staple requirements in online assessments—for example, "find the second highest salary" or "list the top 3 cities by revenue". Understanding execution order and tie-breaking keeps your output deterministic.

## Key concepts

- **Logical execution order**: `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `DISTINCT` → `ORDER BY` → `LIMIT / OFFSET`. Because `ORDER BY` runs after `SELECT`, it can reference column aliases defined in `SELECT`.
- **Multi-column sorting**: `ORDER BY score DESC, name ASC` sorts by `score` descending first, then breaks ties alphabetically by `name`.
- **`NULLS FIRST` / `NULLS LAST`**: Different databases place `NULL`s differently when sorting; PostgreSQL puts `NULL`s last for `ASC` and first for `DESC` unless specified.
- **`DISTINCT` scope**: `DISTINCT` applies to the entire combination of selected columns, not just the first column.
- **`LIMIT` and `OFFSET`**: `LIMIT n` caps the returned rows; `OFFSET k` skips the first `k` rows. Large `OFFSET` values get slow on big tables because skipped rows are still scanned.

## Examples

### 1. Deterministic Top-N with tie-breaking and `OFFSET`

```sql
-- Get the 2nd and 3rd highest paid employees, breaking ties by employee_id
SELECT DISTINCT salary
FROM employees
ORDER BY salary DESC
LIMIT 2 OFFSET 1;
```

Using `DISTINCT salary` ensures duplicate top salaries don't cause the second-highest query to return the same salary twice.

### 2. Multi-column sort with `NULL` placement

```sql
-- Show highest rated mentors first, pushing unrated mentors to the bottom
SELECT mentor_id, full_name, rating
FROM mentors
ORDER BY rating DESC NULLS LAST, full_name ASC;
```

`NULLS LAST` prevents unrated (`NULL`) mentors from appearing at the top when sorting descending.

## Common mistakes

- Writing `SELECT DISTINCT a, b` thinking `DISTINCT` only deduplicates `a` (it deduplicates the `(a, b)` pair).
- Using `LIMIT 1 OFFSET 1` for "second highest salary" without `DISTINCT` (fails when two people share the highest salary).
- Expecting `ORDER BY` without a tie-breaker to return rows in the same order every time when values repeat.
- Using `SELECT DISTINCT` alongside `ORDER BY` on a column not included in the `SELECT` list (raises an error in SQL).

## Interview questions

1. **Why can `ORDER BY` use an alias defined in `SELECT`, while `WHERE` cannot?**  
   In SQL's logical execution order, `WHERE` executes before `SELECT`, so aliases don't exist yet. `ORDER BY` executes after `SELECT`.

2. **How do you find the 2nd highest salary using `LIMIT` and `OFFSET`?**  
   `SELECT DISTINCT salary FROM employees ORDER BY salary DESC LIMIT 1 OFFSET 1;` (note: returns empty if fewer than 2 distinct salaries exist).

3. **What is the difference between `COUNT(DISTINCT col)` and `SELECT DISTINCT col`?**  
   `SELECT DISTINCT` returns unique rows in the result set; `COUNT(DISTINCT col)` returns a single integer count of unique non-null values in `col`.

4. **Why is `OFFSET` slow for deep pagination (e.g., page 500)?**  
   The database still has to read and sort the first `OFFSET + LIMIT` rows before discarding the skipped ones. Keyset pagination (`WHERE id > last_seen_id`) avoids this.

5. **Can you sort by a column that is not in the `SELECT` clause?**  
   Yes, in standard queries—unless `SELECT DISTINCT` is used, in which case `ORDER BY` expressions must appear in the `SELECT` list.

## References

- [PostgreSQL Sorting Rows (ORDER BY)](https://www.postgresql.org/docs/current/queries-order.html)
- [PostgreSQL LIMIT and OFFSET](https://www.postgresql.org/docs/current/queries-limit.html)
