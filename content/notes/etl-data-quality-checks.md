---
topic_id: etl-data-quality-checks
skill: Data Cleaning & ETL Concepts
title: Automated Data Quality Checks
reference_links:
  - https://docs.getdbt.com/docs/build/data-tests
  - https://docs.greatexpectations.io/docs/home/
---

## Overview

Silent data bugs—like a `JOIN` that accidentally doubles row counts or an upstream API returning `NULL` user IDs—destroy stakeholder trust faster than a visible crash. **Automated Data Quality (DQ) Checks** act like unit tests for your data tables, catching schema drift, duplicates, and broken metrics *before* dashboards refresh.

## Key concepts

- **The Four Core Generic Data Tests (dbt / Great Expectations standard)**:
  1. **`not_null`**: Critical columns (`order_id`, `user_id`, `created_at`) must never be `NULL`.
  2. **`unique`**: Primary keys (`order_id`) must have zero duplicates.
  3. **`accepted_values`**: Categorical columns (`status`) must only contain expected values (`['pending', 'paid', 'refunded']`).
  4. **`relationships` (Referential Integrity)**: Every `user_id` in `fact_orders` must exist in `dim_users` (catches orphan rows).
- **Volume, Freshness & Reconciliation Checks**:
  - **Freshness**: Latest `max(created_at)` must be within the SLA (e.g., `< 2 hours` old).
  - **Row-Count Anomaly**: Today's row count shouldn't drop >30% or spike >3x vs the 7-day rolling average.
  - **Metric Reconciliation**: `SUM(revenue)` in the Gold table should match `SUM(revenue)` in the Silver/source table within rounding tolerance.
- **Circuit Breaker ("Write-Audit-Publish" Pattern)**:
  - Load new data into a **staging table**, run automated DQ checks (**Audit**), and **Publish** (swap into production) *only if critical checks pass*.

| DQ Check | What It Catches | Severity Action |
| --- | --- | --- |
| `unique(order_id)` | Accidental `JOIN` fan-out / duplicate load | **Fail** (block publish) |
| `not_null(user_id)` | Broken client tracking / schema change | **Fail** (block publish) |
| `accepted_values(status)` | Unexpected upstream enum (`"cancelled_v2"`) | **Warn / Fail** |
| `freshness < 2h` | Stalled upstream cron or API outage | **Alert on-call** |

## Examples

### 1. Automated Write-Audit-Publish data quality gate in Python

```python
VALID_STATUSES = {"pending", "paid", "refunded"}
dim_users = {"U1", "U2", "U3"}

staging_orders = [
    {"order_id": 1, "user_id": "U1", "status": "paid", "amount": 100},
    {"order_id": 2, "user_id": "U2", "status": "paid", "amount": 200},
    {"order_id": 2, "user_id": "U9", "status": "invalid_state", "amount": -50},  # multiple bugs
]

def run_quality_checks(rows, valid_users):
    errors = []
    seen_ids = set()
    for idx, r in enumerate(rows):
        if r.get("order_id") is None or r.get("user_id") is None:
            errors.append(f"Row {idx}: null key")
        if r["order_id"] in seen_ids:
            errors.append(f"Row {idx}: duplicate order_id={r['order_id']}")
        seen_ids.add(r["order_id"])
        if r["user_id"] not in valid_users:
            errors.append(f"Row {idx}: orphan user_id={r['user_id']}")
        if r["status"] not in VALID_STATUSES:
            errors.append(f"Row {idx}: unexpected status={r['status']}")
        if r["amount"] < 0:
            errors.append(f"Row {idx}: negative amount={r['amount']}")
    return errors

failures = run_quality_checks(staging_orders, dim_users)
print("DQ Passed?", len(failures) == 0)
for err in failures:
    print(" -", err)
```

Expected output:

```text
DQ Passed? False
 - Row 2: duplicate order_id=2
 - Row 2: orphan user_id=U9
 - Row 2: unexpected status=invalid_state
 - Row 2: negative amount=-50
```

## Common mistakes

- **Running quality checks *after* overwriting production tables**: By the time an alert fires, executives have already seen broken numbers on the dashboard; use **Write-Audit-Publish** on staging first.
- **Alert fatigue from noisy warnings**: If non-critical checks page engineers every morning, real failures get ignored—separate **hard blockers (`error`)** from **soft alerts (`warn`)**.
- **Testing only row count > 0**: A table can have 10,000 rows while every `revenue` cell is `NULL` or duplicated 2x by a bad `JOIN`.
- **Ignoring schema drift**: An upstream team renaming `user_id` to `account_id` or changing an integer to a string should fail loudly at ingestion.

## Interview questions

1. **What are the four foundational data quality tests you should put on any warehouse table?**
   **`unique`** (on primary keys), **`not_null`** (on required keys/timestamps), **`accepted_values`** (on categorical/status enums), and **`relationships`** (referential integrity against dimension tables).
2. **What is the Write-Audit-Publish (WAP) pattern?**
   Writing new pipeline output to an isolated staging table/branch, running automated data quality tests (**Audit**), and swapping/publishing to production only if all critical checks pass.
3. **Why is checking `row_count > 0` not enough to guarantee pipeline health?**
   A table can be non-empty yet contain duplicated rows from a many-to-many join, stale data from yesterday, `NULL` metrics, or unexpected negative amounts.
4. **How do you catch silent upstream delays in a scheduled pipeline?**
   Add a **data freshness test** comparing `MAX(event_timestamp)` against `CURRENT_TIMESTAMP` and alerting if the lag exceeds the SLA.
5. **What is Schema Drift, and how should an ETL pipeline handle it?**
   Unexpected additions, removals, or type changes in source columns; pipelines should enforce a **schema contract** that fails loudly on breaking changes (missing/retyped keys) rather than silently inserting `NULL`s.
6. **How do you decide whether a failing data check should block the pipeline vs only send a warning?**
   Block publishing on **structural/accuracy failures** (duplicate PKs, null keys, broken reconciliation); send a **warning** for non-breaking anomalies (e.g., a slight uptick in optional-field nulls).

## References

- [dbt Documentation: Data tests](https://docs.getdbt.com/docs/build/data-tests)
- [Great Expectations Documentation](https://docs.greatexpectations.io/docs/home/)
