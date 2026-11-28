---
topic_id: sql-ctes
skill: SQL
title: Common Table Expressions (CTEs)
reference_links:
  - https://www.postgresql.org/docs/current/queries-with.html
---

## Overview

Common Table Expressions (`WITH` clauses) let you define temporary named result sets for the duration of a single SQL statement. In placement coding rounds, CTEs make multi-step analytics queries—like cohort retention, funnel steps, or filtering window functions—far easier to read and debug than deeply nested subqueries.

## Key concepts

- **Basic syntax**: `WITH cte_name AS (SELECT ...) SELECT ... FROM cte_name;`.
- **Chaining CTEs**: You can define multiple comma-separated CTEs (`WITH step1 AS (...), step2 AS (...)`), where later CTEs can reference earlier ones.
- **Scope**: A CTE only exists for that single query; it does not create a persistent view or table.
- **Recursive CTEs (`WITH RECURSIVE`)**: Consists of an anchor member (`SELECT ...`) `UNION ALL` a recursive member referencing the CTE itself—used to traverse org charts, category trees, or generate date series.
- **CTE vs Subquery vs Temp Table**: CTEs improve readability and support recursion. Unlike temp tables, CTEs cannot be indexed separately across multiple statements.

## Examples

### 1. Chaining two CTEs for retention / top-customer analysis

```sql
WITH customer_spend AS (
  SELECT customer_id,
         SUM(amount) AS total_spent,
         COUNT(*) AS order_count
  FROM orders
  WHERE status = 'completed'
  GROUP BY customer_id
),
ranked_customers AS (
  SELECT customer_id,
         total_spent,
         order_count,
         RANK() OVER (ORDER BY total_spent DESC) AS spend_rank
  FROM customer_spend
)
SELECT customer_id, total_spent, order_count
FROM ranked_customers
WHERE spend_rank <= 5;
```

Splitting aggregation (`customer_spend`) and ranking (`ranked_customers`) into two CTEs keeps each step easy to verify.

### 2. Recursive CTE: Generating numbers 1 to 5

```sql
WITH RECURSIVE nums AS (
  SELECT 1 AS n
  UNION ALL
  SELECT n + 1
  FROM nums
  WHERE n < 5
)
SELECT n FROM nums;
```

The `WHERE n < 5` stop condition prevents an infinite loop.

## Common mistakes

- Putting a `WITH` keyword before every CTE in a chain (only write `WITH` once at the top, separated by commas).
- Leaving a trailing comma after the last CTE before the main `SELECT`.
- Forgetting the termination condition in a `WITH RECURSIVE` query.
- Assuming a CTE is always materialized once—modern PostgreSQL may inline non-recursive CTEs into the outer query plan unless `MATERIALIZED` is specified.

## Interview questions

1. **Why use a CTE instead of a nested subquery?**  
   CTEs read top-to-bottom, can be referenced multiple times in the main query without rewriting the subquery, and support recursion.

2. **What is the difference between a CTE and a SQL View?**  
   A CTE is temporary and scoped to one query execution. A View is a saved database object stored in the catalog that any future query can reference.

3. **When do you need `WITH RECURSIVE`?**  
   When querying hierarchical or graph-like data of unknown depth (such as manager-employee trees or bill-of-materials) or generating sequences.

4. **Can you use `INSERT`, `UPDATE`, or `DELETE` with a CTE?**  
   Yes, in PostgreSQL you can wrap data-modifying statements (`DELETE ... RETURNING *`) inside a CTE, though standard `SELECT` CTEs are what interviews focus on.

5. **What are the two required parts of a recursive CTE?**  
   An anchor (base) query that produces initial rows, combined via `UNION` or `UNION ALL` with a recursive term that references the CTE itself and has a stopping condition.

## References

- [PostgreSQL WITH Queries (Common Table Expressions)](https://www.postgresql.org/docs/current/queries-with.html)
