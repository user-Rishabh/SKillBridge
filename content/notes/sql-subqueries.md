---
topic_id: sql-subqueries
skill: SQL
title: Subqueries & Correlated Subqueries
reference_links:
  - https://www.postgresql.org/docs/current/functions-subquery.html
  - https://www.postgresql.org/docs/current/queries-table-expressions.html
---

## Overview

Subqueries let you nest a `SELECT` statement inside another query—useful when filtering against a dynamic aggregate (like "employees earning above their department average") or checking existence in another table.

## Key concepts

- **Scalar subquery**: Returns a single row and single column (1 value), used in `SELECT` or `WHERE col > (...)`. Throws a runtime error if it returns more than one row.
- **Multi-row subquery**: Returns one column and multiple rows, paired with `IN`, `ANY`, or `ALL`.
- **Derived table (`FROM (...) AS sub`)**: Uses a subquery as a temporary table so you can aggregate an aggregate or filter window functions.
- **Correlated subquery**: References a column from the outer query, so it logically re-evaluates for each outer row.
- **`EXISTS` vs `IN`**: `EXISTS` stops scanning as soon as it finds the first match and handles `NULL`s safely, whereas `NOT IN` fails silently if the inner query returns `NULL`.

## Examples

### 1. Correlated subquery: Above department average

```sql
-- Employees earning strictly more than their own department's average
SELECT e.emp_id, e.name, e.department_id, e.salary
FROM employees e
WHERE e.salary > (
  SELECT AVG(e2.salary)
  FROM employees e2
  WHERE e2.department_id = e.department_id
);
```

For each employee `e`, the inner query computes the average salary for `e.department_id` and compares `e.salary` against it.

### 2. Safe existence check with `EXISTS`

```sql
-- Products that have at least one 5-star review
SELECT p.product_id, p.title
FROM products p
WHERE EXISTS (
  SELECT 1
  FROM reviews r
  WHERE r.product_id = p.product_id
    AND r.rating = 5
);
```

`SELECT 1` inside `EXISTS` is a standard convention because `EXISTS` only checks whether at least one matching row exists.

## Common mistakes

- Returning multiple rows from a scalar subquery (`WHERE salary = (SELECT salary FROM ...)` instead of `IN`).
- Forgetting to alias a derived table in `FROM (...) AS sub` (required by PostgreSQL and MySQL).
- Using `NOT IN (SELECT manager_id FROM employees)` when `manager_id` can be `NULL`—use `NOT EXISTS` instead.

## Interview questions

1. **What is the difference between a regular (non-correlated) subquery and a correlated subquery?**  
   A non-correlated subquery runs independently once and passes its result to the outer query. A correlated subquery references an outer column and depends on each outer row.

2. **Why is `NOT EXISTS` usually preferred over `NOT IN`?**  
   `NOT EXISTS` evaluates to `TRUE` even if the inner table contains `NULL`s, whereas `NOT IN` returns zero rows whenever any `NULL` is present in the inner result.

3. **When does a scalar subquery fail with an error?**  
   When it returns more than one row in a context expecting a single value (e.g., after `=` or `>`).

4. **How do you find the maximum of an average (e.g., highest average salary across departments) using a subquery?**  
   Wrap the grouped `AVG` query as a derived table in `FROM` and select `MAX(avg_sal)` from it.

5. **Which is faster: a `JOIN` or a correlated subquery?**  
   Modern optimizers often rewrite simple `EXISTS` / `IN` subqueries into joins, but deeply nested correlated subqueries can perform worse than an explicit `JOIN` or window function.

## References

- [PostgreSQL Subquery Expressions](https://www.postgresql.org/docs/current/functions-subquery.html)
- [PostgreSQL Table Expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html)
