---
topic_id: dbms-concurrency-locking
skill: Operating Systems & DBMS
title: DBMS Concurrency Control & Locks
reference_links:
  - https://www.postgresql.org/docs/current/mvcc.html
  - https://www.postgresql.org/docs/current/explicit-locking.html
---

## Overview

When hundreds of users update bank balances or book tickets simultaneously, the DBMS must keep data consistent without serializing the entire system to one user at a time. In placement interviews, this bridges OS synchronization and SQL transactions: you should know **shared vs. exclusive locks**, **Two-Phase Locking (2PL)**, **isolation anomalies (dirty, non-repeatable, phantom reads)**, and **MVCC (Multi-Version Concurrency Control)**.

## Key concepts

- **Shared (`S`) vs. Exclusive (`X`) Locks**:
  - **Shared (`S`) lock**: Multiple transactions can read a row simultaneously, but none can write to it while `S` locks are held.
  - **Exclusive (`X`) lock**: Only one transaction can hold an `X` lock to modify a row; it blocks both other `S` and `X` locks on that row.
- **Two-Phase Locking (2PL)**: Every transaction has a **Growing Phase** (acquires locks, releases none) and a **Shrinking Phase** (releases locks, acquires none). **Strict 2PL** holds all `X` locks until `COMMIT`/`ROLLBACK`, guaranteeing **conflict serializability** and avoiding cascading rollbacks.
- **Concurrency Anomalies**:
  - **Dirty Read**: Reading uncommitted changes from another transaction that may later roll back.
  - **Non-Repeatable Read**: Reading the same row twice in one transaction and seeing different values because another transaction committed an `UPDATE`.
  - **Phantom Read**: Re-running a range query (`WHERE dept = 'IT'`) and seeing new rows inserted/committed by another transaction.
- **MVCC (Multi-Version Concurrency Control)**: Used by PostgreSQL and MySQL InnoDB—keeps row versions with transaction timestamps so **readers do not block writers and writers do not block readers**.

| Isolation Level | Dirty Read | Non-Repeatable Read | Phantom Read |
| --- | --- | --- | --- |
| Read Uncommitted | Possible | Possible | Possible |
| Read Committed | Prevented | Possible | Possible |
| Repeatable Read | Prevented | Prevented | Possible (prevented in PG MVCC) |
| Serializable | Prevented | Prevented | Prevented |

## Examples

### 1. Atomic conditional update inside a SQL transaction

Using `BEGIN` / `COMMIT` with a guarded `WHERE` clause prevents overdrawing an account even under concurrent transactions.

<!-- setup -->
```sql
CREATE TABLE accounts (
  acct_id INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  balance INTEGER NOT NULL
);
INSERT INTO accounts VALUES (1, 'Asha', 1000), (2, 'Rohan', 500);
```

```sql
BEGIN TRANSACTION;
UPDATE accounts
SET balance = balance - 300
WHERE acct_id = 1 AND balance >= 300;
UPDATE accounts
SET balance = balance + 300
WHERE acct_id = 2;
COMMIT;

SELECT acct_id, owner, balance FROM accounts ORDER BY acct_id;
```

### 2. Explicit row-level locking in PostgreSQL (`FOR UPDATE`)

In PostgreSQL/MySQL, `SELECT ... FOR UPDATE` acquires an exclusive row lock so concurrent checkouts wait until the current transaction commits.

<!-- norun -->
```sql
BEGIN;
SELECT balance FROM accounts WHERE acct_id = 1 FOR UPDATE;
UPDATE accounts SET balance = balance - 300 WHERE acct_id = 1;
COMMIT;
```

## Common mistakes

- **Reading a balance in application code, checking `balance >= 300` in Python/Java, and then running `UPDATE accounts SET balance = new_val`**: Two concurrent requests can both read `1000` and overwrite each other (Lost Update). Use `SET balance = balance - 300 WHERE balance >= 300` or `SELECT ... FOR UPDATE`.
- **Assuming `2PL` prevents deadlocks**: 2PL guarantees **serializability**, not deadlock freedom. DBMS engines detect lock-wait cycles and abort one victim transaction.
- **Running `SERIALIZABLE` everywhere unnecessarily**: Higher isolation reduces throughput or increases serialization retries; `READ COMMITTED` (PostgreSQL default) or `REPEATABLE READ` (MySQL InnoDB default) suits most workloads.
- **Holding transactions open during external HTTP calls**: Keeps row locks held for seconds and stalls other users.

## Interview questions

1. **What is the difference between a shared lock and an exclusive lock?**  
   A shared (`S`) lock allows multiple transactions to read a row concurrently while blocking writes, whereas an exclusive (`X`) lock gives a single transaction write access and blocks all other `S` and `X` locks on that item.

2. **What is Strict Two-Phase Locking (Strict 2PL), and why is it used?**  
   In Strict 2PL, a transaction acquires locks as needed and holds all exclusive locks until `COMMIT` or `ROLLBACK`. This guarantees conflict serializability and prevents cascading aborts.

3. **Explain the difference between a non-repeatable read and a phantom read.**  
   A non-repeatable read happens when the **same existing row** has different column values on a second read due to a committed `UPDATE`. A phantom read happens when a **range query** returns a different set of rows because another transaction committed an `INSERT` or `DELETE`.

4. **How does MVCC allow readers and writers to run concurrently without blocking?**  
   Instead of overwriting rows in place, MVCC stores versioned row snapshots; each transaction reads the latest committed version visible to its snapshot while writers create new versions.

5. **How does a DBMS handle deadlocks between two transactions?**  
   The DBMS maintains a wait-for graph (or uses lock wait timeouts); when it detects a cycle, it rolls back one transaction (the deadlock victim) so the other can proceed.

## References

- [PostgreSQL Documentation — Multiversion Concurrency Control (MVCC)](https://www.postgresql.org/docs/current/mvcc.html)
- [PostgreSQL Documentation — Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html)
