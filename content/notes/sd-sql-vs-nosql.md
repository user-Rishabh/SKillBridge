---
topic_id: sd-sql-vs-nosql
skill: System Design Basics
title: SQL vs NoSQL Tradeoffs
reference_links:
  - https://www.postgresql.org/docs/current/tutorial-concepts.html
  - https://docs.python.org/3/library/sqlite3.html
---

## Overview

"Would you choose SQL or NoSQL for this system, and why?" is a staple question in placement and system design interviews. Neither is universally better: **relational (SQL) databases** excel at structured schemas, joins, and ACID transactions, while **NoSQL databases** (Document, Key-Value, Wide-Column, Graph) trade strict joins and cross-table transactions for flexible schemas and horizontal sharding at massive scale.

## Key concepts

- **Relational (SQL) Databases** (PostgreSQL, MySQL): Store data in normalized tables with fixed schemas, foreign keys, rich `JOIN` queries, and **ACID** transactions. Best for financial ledgers, e-commerce orders, and relational business data.
- **NoSQL Categories**:
  - **Document Store** (MongoDB): JSON-like documents; great for hierarchical self-contained records (catalog items, user profiles) with varying attributes.
  - **Key-Value Store** (Redis, DynamoDB): Ultra-fast `O(1)` lookup by key; ideal for sessions, carts, and feature flags.
  - **Wide-Column** (Cassandra): Optimized for high-throughput time-series or append-heavy writes across distributed nodes.
  - **Graph DB** (Neo4j): Stores nodes and edges; ideal for social networks and fraud-ring traversal.
- **Vertical Scaling vs. Horizontal Sharding**: SQL databases scale vertically easily and scale reads via **read replicas**, while horizontal write sharding across nodes is complex. Many NoSQL stores are built with **sharding (partition keys)** from day one.
- **CAP Theorem (in brief)**: During a network **Partition (`P`)**, a distributed data store must choose between **Consistency (`C`)** (every read sees the latest write) and **Availability (`A`)** (every non-failing node returns a response).

| Factor | SQL (PostgreSQL / MySQL) | NoSQL (MongoDB / DynamoDB / Redis) |
| --- | --- | --- |
| Schema | Fixed, enforced at write | Flexible / schema-on-read |
| Relationships & Joins | Native `JOIN`s + foreign keys | Denormalized / embedded documents |
| Transactions | Strong multi-row ACID | Often single-document/item atomic |
| Horizontal Write Scaling | Harder (manual sharding) | Built-in partitioning by shard key |
| Best Fit | Payments, inventory, bookings | Logs, feeds, sessions, catalogs |

## Examples

### 1. Relational normalized query (SQLite) vs. Denormalized Document model

In SQL, an order and its line items stay normalized across two tables and combine via `JOIN`:

<!-- setup -->
```sql
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, user_name TEXT);
CREATE TABLE order_items (item_id INTEGER PRIMARY KEY, order_id INTEGER, product TEXT, qty INTEGER);
INSERT INTO orders VALUES (101, 'Riya');
INSERT INTO order_items VALUES (1, 101, 'Mouse', 1), (2, 101, 'Notebook', 2);
```

```sql
SELECT o.order_id, o.user_name, i.product, i.qty
FROM orders o
JOIN order_items i ON o.order_id = i.order_id
ORDER BY i.item_id;
```

In a Document NoSQL store, you typically embed the items directly inside the order document so a single read fetches everything in one lookup:

```python
order_document = {
    "order_id": 101,
    "user_name": "Riya",
    "items": [
        {"product": "Mouse", "qty": 1},
        {"product": "Notebook", "qty": 2},
    ],
}
print("Item count in 1 read:", len(order_document["items"]))
# Expected output: Item count in 1 read: 2
```

## Common mistakes

- **Choosing NoSQL automatically because "SQL doesn't scale"**: Modern PostgreSQL/MySQL with proper indexes, caching, and read replicas handles millions of users easily. Default to SQL unless you have a clear reason (huge write sharding, schemaless documents, or graph traversals).
- **Modeling highly relational many-to-many data in a Document DB**: Forces awkward multi-round-trip application-level joins and inconsistent duplicated updates.
- **Picking a poor shard/partition key**: Sharding by a monotonic timestamp or low-cardinality field sends all writes to one hot node.
- **Confusing "ACID" with "CAP"**: ACID describes single-node/transaction guarantees; CAP describes distributed availability vs. consistency during network partitions.

## Interview questions

1. **When should you pick a SQL database over a NoSQL database?**  
   Pick SQL when data is structured with clear relationships, requires complex ad-hoc `JOIN`s, or needs strict multi-row ACID transactions (e.g., banking, ticket booking, order management).

2. **When is a Document or Key-Value NoSQL database a better fit?**  
   When records have varying/evolving attributes (product catalogs with different specs), access patterns are primarily key-based, or you need massive horizontal write throughput via partitioning.

3. **How do you scale a SQL database when read traffic grows?**  
   Add indexes on hot query paths, place a Redis cache in front of frequent reads, and add asynchronous **read replicas** while keeping writes on the primary node.

4. **What does the CAP theorem state?**  
   In a distributed system experiencing a network partition (`P`), you cannot simultaneously guarantee both linearizable Consistency (`C`) and 100% Availability (`A`)—you must trade off one for the other.

5. **What is denormalization, and what is its main risk?**  
   Denormalization duplicates data (such as storing `author_name` inside every `post` document) to eliminate joins and speed up reads. Its main risk is **update anomalies** if you update the author's name in one place and miss copies elsewhere.

## References

- [PostgreSQL Documentation — Relational Concepts](https://www.postgresql.org/docs/current/tutorial-concepts.html)
- [Python Standard Library — sqlite3](https://docs.python.org/3/library/sqlite3.html)
