---
topic_id: sql-indexes
skill: SQL
title: Indexes & B-Tree Tradeoffs
reference_links:
  - https://www.postgresql.org/docs/current/indexes-intro.html
  - https://www.postgresql.org/docs/current/indexes-multicolumn.html
---

## Overview

When a table grows from 1,000 rows to 10 million rows, queries without indexes slow to a crawl because the database must read every row on disk (a sequential scan). Knowing how B-Tree indexes work—and when *not* to add one—is a classic backend and SQL interview topic.

## Key concepts

- **What an index does**: Stores a sorted lookup structure (usually a **B-Tree**) mapping indexed column values to row locations on disk, turning an `O(N)` full table scan into an `O(log N)` tree lookup.
- **When indexes help**: Columns frequently used in `WHERE`, `JOIN ... ON`, `ORDER BY`, and `GROUP BY`—especially on high-cardinality columns (many distinct values like `email` or `user_id`).
- **Composite (multi-column) indexes & leftmost prefix rule**: An index on `(user_id, created_at)` speeds up queries filtering by `user_id` alone OR `(user_id, created_at)`, **not** queries filtering by `created_at` alone.
- **Clustered vs Non-clustered index**:
  - A **clustered index** determines the physical order of rows in the table (at most 1 per table, e.g., MySQL InnoDB primary key).
  - A **non-clustered index** is a separate structure storing keys + pointers back to the table heap.
- **Write tradeoff**: Every `INSERT`, `UPDATE`, or `DELETE` on an indexed column must also update all relevant indexes, slowing down writes and using extra disk/RAM.

## Examples

### 1. Creating a composite index following the leftmost prefix rule

```sql
-- Speeds up queries like: WHERE user_id = $1 ORDER BY created_at DESC
CREATE INDEX idx_orders_user_created
ON orders (user_id, created_at DESC);
```

Because `user_id` comes first, the database jumps straight to that user's slice of the B-Tree, already sorted by `created_at DESC`.

### 2. Partial index for common filtered queries

```sql
-- Index only active/unprocessed jobs to keep the index tiny and fast
CREATE INDEX idx_jobs_pending
ON background_jobs (created_at)
WHERE status = 'pending';
```

## Common mistakes

- Indexing every column in a table (hurts write throughput and bloats memory).
- Wrapping an indexed column in a function inside `WHERE` (e.g., `WHERE LOWER(email) = ...` or `WHERE YEAR(created_at) = 2026`), which prevents the database from using a plain index on `email` or `created_at`.
- Putting the lower-selectivity column first in a composite index or querying only the second column and expecting the index to be used.
- Adding an index on a tiny 50-row lookup table (a sequential scan is faster anyway).

## Interview questions

1. **How does a B-Tree index speed up `SELECT` queries?**  
   It keeps keys sorted in a balanced tree of shallow depth so the engine finds matching row pointers in `O(log N)` comparisons instead of scanning all `N` rows.

2. **What are the downsides of adding too many indexes?**  
   Indexes consume extra storage and slow down `INSERT`, `UPDATE`, and `DELETE` operations because each index must be kept in sync.

3. **Explain the leftmost prefix rule for composite indexes.**  
   An index on `(a, b, c)` can accelerate lookups on `(a)`, `(a, b)`, and `(a, b, c)`, but cannot efficiently serve lookups on `(b)` or `(c)` alone.

4. **Why doesn't `WHERE LOWER(email) = 'a@b.com'` use a standard index on `email`?**  
   The index stores raw `email` values, not transformed lowercase values. Either use an expression index `ON users (LOWER(email))` or store normalized lowercase emails.

5. **What is a covering index?**  
   An index that includes all columns needed by a query (`SELECT` + `WHERE`), allowing an **Index-Only Scan** without touching the main table heap.

## References

- [PostgreSQL Indexes Introduction](https://www.postgresql.org/docs/current/indexes-intro.html)
- [PostgreSQL Multicolumn Indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
