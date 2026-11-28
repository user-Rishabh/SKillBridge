---
topic_id: sql-transactions
skill: SQL
title: Transactions & ACID Properties
reference_links:
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/transaction-iso.html
---

## Overview

Whenever multiple SQL writes must succeed or fail together—such as transferring money between accounts or placing an order while decrementing inventory—you wrap them in a transaction. Interviewers test ACID definitions and concurrency anomalies like dirty reads and lost updates.

## Key concepts

- **Transaction commands**: `BEGIN;` starts a transaction, `COMMIT;` makes all changes permanent, and `ROLLBACK;` undoes everything since `BEGIN;`.
- **ACID properties**:
  - **Atomicity**: All-or-nothing; if any statement fails, the whole transaction rolls back.
  - **Consistency**: Every committed transaction moves the database from one valid state to another, respecting all constraints.
  - **Isolation**: Concurrent transactions do not corrupt each other's intermediate state.
  - **Durability**: Once committed, changes survive crashes or power loss (via write-ahead logs).
- **Concurrency anomalies**:
  - **Dirty read**: Reading uncommitted changes from another transaction that might later roll back.
  - **Non-repeatable read**: Reading the same row twice in one transaction and seeing different values because another transaction updated and committed it in between.
  - **Phantom read**: Re-running a range query in one transaction and seeing new rows inserted by another committed transaction.
- **Isolation levels** (from weakest to strongest): `READ UNCOMMITTED`, `READ COMMITTED` (PostgreSQL default), `REPEATABLE READ`, `SERIALIZABLE`.

## Examples

### 1. Atomic bank transfer with `BEGIN` / `COMMIT`

```sql
BEGIN;

UPDATE accounts
SET balance = balance - 500
WHERE account_id = 101 AND balance >= 500;

UPDATE accounts
SET balance = balance + 500
WHERE account_id = 202;

COMMIT;
```

If the database crashes after the first `UPDATE` before `COMMIT`, atomicity guarantees account `101` is not debited without crediting account `202`.

### 2. Locking a row for safe concurrent updates

```sql
BEGIN;
SELECT stock_qty FROM products WHERE product_id = 42 FOR UPDATE;
-- Application checks stock_qty > 0, then updates:
UPDATE products SET stock_qty = stock_qty - 1 WHERE product_id = 42;
COMMIT;
```

`SELECT ... FOR UPDATE` locks the selected row until `COMMIT`, preventing two concurrent buyers from overselling the last item.

## Common mistakes

- Running two dependent `UPDATE`s in auto-commit mode without `BEGIN` / `COMMIT` (leaving partial state if the second fails).
- Holding a transaction open while waiting on slow external HTTP calls (locks stay held and block other users).
- Assuming `READ COMMITTED` prevents two concurrent readers from reading the same balance and both subtracting from it (use atomic `UPDATE ... WHERE balance >= amount` or `SELECT ... FOR UPDATE`).

## Interview questions

1. **What does ACID stand for in databases?**  
   Atomicity, Consistency, Isolation, and Durability.

2. **What is the difference between a dirty read and a non-repeatable read?**  
   A dirty read sees *uncommitted* data from another transaction. A non-repeatable read sees *committed* updates made by another transaction between two reads of the same row.

3. **What is the default isolation level in PostgreSQL vs MySQL InnoDB?**  
   PostgreSQL defaults to `READ COMMITTED`; MySQL InnoDB defaults to `REPEATABLE READ`.

4. **How do you prevent a race condition when two users try to book the last seat at the same time?**  
   Use a transaction with `SELECT ... FOR UPDATE` (pessimistic locking), an atomic conditional update (`WHERE seats_left > 0`), or optimistic locking with a `version` column.

5. **What is a deadlock, and how do databases handle it?**  
   Transaction A waits for a lock held by B while B waits for a lock held by A. The database detects the cycle and aborts one transaction so the other can proceed.

## References

- [PostgreSQL Transactions Tutorial](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [PostgreSQL Transaction Isolation Levels](https://www.postgresql.org/docs/current/transaction-iso.html)
