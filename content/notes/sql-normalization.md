---
topic_id: sql-normalization
skill: SQL
title: Normalization (1NF, 2NF, 3NF)
reference_links:
  - https://www.postgresql.org/docs/current/ddl-basics.html
---

## Overview

Normalization is the process of organizing relational tables to reduce duplicate data and prevent insert, update, and delete anomalies. In placement interviews, you are often asked to explain 1NF, 2NF, and 3NF with a concrete example—and when controlled denormalization makes sense.

## Key concepts

- **Why normalize?** Without normalization, updating one user's city might require updating 500 order rows (update anomaly), or deleting the last order might erase the only copy of a product's price (delete anomaly).
- **1NF (First Normal Form)**:
  - Every column holds atomic (single) values—no comma-separated lists or nested arrays in one cell.
  - Each row is uniquely identifiable (has a primary key).
- **2NF (Second Normal Form)**:
  - Must already be in 1NF.
  - Every non-key column must depend on the **entire** primary key (no partial dependencies). Only applies when the primary key is composite.
- **3NF (Third Normal Form)**:
  - Must already be in 2NF.
  - No transitive dependencies: non-key columns must depend **only** on the primary key, not on another non-key column.
- **Denormalization**: Intentionally duplicating certain fields (e.g., storing `unit_price_at_purchase` on `order_items`, or caching `order_count` on `users`) to speed up reads or preserve historical snapshots.

## Examples

### 1. Fixing 1NF, 2NF, and 3NF step-by-step

```sql
-- Unnormalized: comma-separated skills & redundant department_head
-- Bad: enrollments(student_id, course_id, student_name, dept_name, dept_head)

-- 3NF Normalized Design:
CREATE TABLE departments (
  dept_id SERIAL PRIMARY KEY,
  dept_name TEXT NOT NULL,
  dept_head TEXT NOT NULL
);

CREATE TABLE students (
  student_id SERIAL PRIMARY KEY,
  student_name TEXT NOT NULL,
  dept_id INTEGER REFERENCES departments(dept_id)
);

CREATE TABLE enrollments (
  student_id INTEGER REFERENCES students(student_id),
  course_id INTEGER,
  PRIMARY KEY (student_id, course_id)
);
```

Moving `student_name` out of `enrollments` removes the partial dependency on `student_id` (2NF), and moving `dept_head` into `departments` removes the transitive dependency `student_id -> dept_id -> dept_head` (3NF).

## Common mistakes

- Storing comma-separated tags like `'sql,python,git'` inside a single text column (violates 1NF and makes querying/indexing painful).
- Confusing 2NF and 3NF in interviews (remember: 2NF = no partial dependency on part of a composite key; 3NF = no transitive dependency between non-key columns).
- Over-normalizing historical snapshot fields (for instance, `orders` *should* copy `shipping_address` or `unit_price` at checkout time so future profile edits don't rewrite past invoices).

## Interview questions

1. **What are the three data anomalies that normalization prevents?**  
   Insertion anomalies (can't add a record without unrelated data), update anomalies (must update copies in many rows), and deletion anomalies (deleting one record wipes out unrelated facts).

2. **Explain 1NF, 2NF, and 3NF in one sentence each.**  
   1NF ensures atomic single values per cell and a primary key; 2NF removes partial dependencies on composite keys; 3NF removes transitive dependencies between non-key attributes.

3. **Can a table with a single-column primary key violate 2NF?**  
   No—if it is already in 1NF and has a single-column primary key, partial dependency is impossible, so it is automatically in 2NF.

4. **When would you intentionally denormalize a table?**  
   In read-heavy analytics/BI star schemas to avoid expensive multi-table joins, or when capturing point-in-time snapshots like invoice prices.

5. **What is BCNF (Boyce-Codd Normal Form)?**  
   A stricter version of 3NF where for every non-trivial functional dependency `X -> Y`, `X` must be a superkey.

## References

- [PostgreSQL Table Basics](https://www.postgresql.org/docs/current/ddl-basics.html)
