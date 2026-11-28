---
topic_id: sql-query-optimization
skill: SQL
title: Query Optimization Basics (EXPLAIN)
reference_links:
  - https://www.postgresql.org/docs/current/using-explain.html
  - https://www.postgresql.org/docs/current/performance-tips.html
---

## Overview

In backend and data engineering interviews, writing a query that gives the right answer is step one—making sure it doesn't time out on 10 million rows is step two. Understanding `EXPLAIN ANALYZE` and common query anti-patterns helps you diagnose slow endpoints quickly.

## Key concepts

- **`EXPLAIN` vs `EXPLAIN ANALYZE`**:
  - `EXPLAIN` shows the query planner's *estimated* execution plan and cost without running the query.
  - `EXPLAIN ANALYZE` actually **executes** the query and reports real execution time and row counts (careful with `INSERT`/`UPDATE`/`DELETE`—wrap in `BEGIN; ... ROLLBACK;`!).
- **Scan types to recognize**:
  - `Seq Scan` (Sequential Scan): Reads the entire table. Fine on small tables; a red flag on huge tables when filtering a single row.
  - `Index Scan` / `Index Only Scan`: Uses an index to jump straight to matching rows.
- **SARGable predicates** (*Search ARGument-able*): Write `WHERE` conditions so the column stands alone (`created_at >= '2026-01-01'`) instead of wrapping it in a function (`EXTRACT(YEAR FROM created_at) = 2026`).
- **Avoid `SELECT *` in production**: Fetches extra columns, increases network/memory overhead, and can prevent fast Index-Only Scans.
- **Limit `N+1` queries**: Fetching 100 orders and running 100 separate queries for each order's customer is much slower than one `JOIN` or `WHERE user_id IN (...)`.

## Examples

### 1. Rewriting a non-SARGable filter to use an index

```sql
-- Slow: prevents using an index on created_at
SELECT order_id, amount
FROM orders
WHERE DATE(created_at) = '2026-05-10';

-- Fast (SARGable): can use an index range scan on created_at
SELECT order_id, amount
FROM orders
WHERE created_at >= '2026-05-10 00:00:00'
  AND created_at < '2026-05-11 00:00:00';
```

Comparing `created_at` directly against a half-open range lets the B-Tree index narrow down the exact day in milliseconds.

### 2. Inspecting a query plan safely

```sql
EXPLAIN ANALYZE
SELECT user_id, total_amount
FROM orders
WHERE user_id = '9a1b2c3d-0000-0000-0000-000000000001';
```

Look for `Index Scan` (fast) vs `Seq Scan` (slow on large tables) and compare `rows=` estimated vs `actual rows=`.

## Common mistakes

- Running `EXPLAIN ANALYZE DELETE FROM ...` on live data without a transaction rollback (it actually executes the delete!).
- Using leading wildcards like `WHERE name LIKE '%son'` and expecting a standard B-Tree index to help (leading `%` forces a scan).
- Using `OR` across two different unindexed columns instead of `UNION ALL` or targeted indexes.
- Using large `OFFSET` for pagination instead of keyset pagination (`WHERE id > last_id LIMIT 20`).

## Interview questions

1. **What is the difference between `EXPLAIN` and `EXPLAIN ANALYZE`?**  
   `EXPLAIN` prints the planner's estimated plan without running the query. `EXPLAIN ANALYZE` runs the query and prints actual timings and actual row counts.

2. **How would you debug a SQL query that suddenly became slow in production?**  
   Run `EXPLAIN ANALYZE` to check for unexpected `Seq Scan`s, stale table statistics (`ANALYZE`), missing indexes on `WHERE`/`JOIN` columns, or non-SARGable expressions.

3. **Why is `WHERE col LIKE '%abc'` slow even when `col` is indexed?**  
   A B-Tree index is sorted from the start of the string (`left-to-right`), so a leading wildcard `%` prevents narrowing the tree range.

4. **What is an N+1 query problem and how do you fix it?**  
   Running 1 query to fetch `N` parent records and then `N` separate queries for child details. Fix it by using a `JOIN` or batching with `WHERE parent_id IN (...)`.

5. **Why can `UNION ALL` be faster than `UNION`?**  
   `UNION` deduplicates rows across both result sets (requiring a sort or hash step), whereas `UNION ALL` simply appends them when duplicates are impossible or acceptable.

## References

- [PostgreSQL Using EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html)
- [PostgreSQL Performance Tips](https://www.postgresql.org/docs/current/performance-tips.html)
