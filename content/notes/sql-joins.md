---
topic_id: sql-joins
skill: SQL
title: INNER, LEFT, RIGHT & SELF Joins
reference_links:
  - https://www.postgresql.org/docs/current/tutorial-join.html
  - https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-JOIN
---

## Overview

Real-world data lives across multiple normalized tables (`users`, `orders`, `products`). Joins are the most tested SQL skill in both Software Developer and Data Analyst interviews—especially `LEFT JOIN` traps and `SELF JOIN` patterns for manager-employee hierarchies.

## Key concepts

- **`INNER JOIN`**: Returns only rows where the join key matches in **both** tables.
- **`LEFT JOIN` (`LEFT OUTER JOIN`)**: Keeps **all** rows from the left table and matching rows from the right table. Unmatched right-table columns become `NULL`.
- **`RIGHT JOIN` / `FULL OUTER JOIN`**: `RIGHT JOIN` keeps all rows from the right table; `FULL OUTER JOIN` keeps all rows from both tables, filling `NULL`s where no match exists.
- **`SELF JOIN`**: Joining a table to itself using two aliases (e.g., `employees e JOIN employees m ON e.manager_id = m.id`) to compare rows or traverse parent-child hierarchies.
- **Anti-join pattern**: `LEFT JOIN ... WHERE right.id IS NULL` finds rows in the left table with **no** matching record in the right table (e.g., users who never placed an order).
- **Many-to-many multiplication**: Joining two tables with multiple matches per key multiplies rows, which can silently inflate `SUM()` or `COUNT(*)` if you don't aggregate before joining.

## Examples

### 1. Anti-join: Finding users with zero orders

```sql
-- Customers who signed up but have never placed an order
SELECT u.user_id, u.full_name, u.email
FROM users u
LEFT JOIN orders o
  ON u.user_id = o.user_id
WHERE o.order_id IS NULL;
```

`LEFT JOIN` preserves every user; checking `o.order_id IS NULL` isolates users who had no match in `orders`.

### 2. Self-join: Employee and manager names

```sql
-- List each employee alongside their manager's name
SELECT e.emp_id,
       e.name AS employee_name,
       m.name AS manager_name
FROM employees e
LEFT JOIN employees m
  ON e.manager_id = m.emp_id;
```

Using `LEFT JOIN` instead of `INNER JOIN` ensures top-level executives (`manager_id IS NULL`) still appear in the output.

## Common mistakes

- Filtering the right table of a `LEFT JOIN` inside `WHERE` (e.g., `WHERE o.status = 'paid'`) — this turns the `LEFT JOIN` into an `INNER JOIN` by dropping all `NULL` rows! Put right-table filters in the `ON` clause (`AND o.status = 'paid'`) if you still want unmatched left rows.
- Forgetting table aliases or producing ambiguous column errors (`column "id" is ambiguous`).
- Missing the `ON` condition or accidentally creating a Cartesian `CROSS JOIN` (`M × N` rows).
- Summing a parent table's column after joining a 1-to-many child table, causing double-counting.

## Interview questions

1. **What happens if you put a filter on the right table in `WHERE` after a `LEFT JOIN`?**  
   Unmatched rows have `NULL` for right-table columns, so `WHERE right.col = 'val'` evaluates to `UNKNOWN` and drops them—effectively converting the `LEFT JOIN` into an `INNER JOIN`. Move the condition into `ON`.

2. **Given Table A with 3 rows `[1, 1, NULL]` and Table B with 2 rows `[1, NULL]`, how many rows do `INNER JOIN` and `LEFT JOIN` return?**  
   `INNER JOIN` returns 2 rows (the two `1`s in A match the one `1` in B; `NULL` never equals `NULL`). `LEFT JOIN` returns 3 rows (the two matched `1`s plus the unmatched `NULL` row from A).

3. **How do you find records in Table A that do not exist in Table B?**  
   Use a `LEFT JOIN` with `WHERE b.id IS NULL`, or use `NOT EXISTS`.

4. **When would you use a `SELF JOIN`?**  
   When rows in the same table relate to each other—such as employees and managers, sequential events, or comparing consecutive days' temperatures.

5. **What is a `CROSS JOIN` and when is it useful?**  
   It produces the Cartesian product of two tables (every row paired with every row). It's useful for generating calendar/category grids before left-joining actual sales.

## References

- [PostgreSQL Joins Tutorial](https://www.postgresql.org/docs/current/tutorial-join.html)
- [PostgreSQL Joined Tables Reference](https://www.postgresql.org/docs/current/queries-table-expressions.html#QUERIES-JOIN)
