---
topic_id: etl-pipeline-basics
skill: Data Cleaning & ETL Concepts
title: Extract, Transform, Load (ETL vs ELT)
reference_links:
  - https://en.wikipedia.org/wiki/Extract,_transform,_load
  - https://www.getdbt.com/blog/what-is-elt
---

## Overview

Raw application logs and production databases are optimized for fast writes, not analytical queries. **Data Pipelines** move and reshape that raw data into clean analytical tables—and understanding **ETL vs ELT**, **full vs incremental loads**, and **idempotency** is essential for data engineering and analytics interviews.

## Key concepts

- **ETL (Extract -> Transform -> Load)**:
  - Extract from sources (APIs, Postgres, CSVs), transform/clean on an intermediate compute server (Python/Spark), and load clean tables into the warehouse.
  - Best when transformations must strip **PII** before storage or when destination warehouses have limited compute.
- **ELT (Extract -> Load -> Transform)**:
  - Extract and load raw data *directly* into a modern cloud warehouse (Snowflake, BigQuery, Redshift, Postgres) first, then transform inside the warehouse using **SQL** (e.g., **dbt**).
  - **Why ELT dominates modern stacks**: Cloud storage is cheap, raw data is preserved for future re-processing, and SQL engines scale transformations easily.
- **Full Load vs Incremental Load**:
  - **Full Load**: Truncate and reload the entire table every run (simple, safe for small dimension tables, too slow for billion-row event tables).
  - **Incremental Load**: Fetch only new or updated rows since the last **watermark** (`updated_at > last_run_ts`).
- **Idempotency & Staging Layers**:
  - **Idempotent Pipeline**: Re-running the same job for `2026-12-03` twice produces the **exact same table state** without duplicating rows (via `MERGE` / `UPSERT` or `DELETE WHERE date = ...` + `INSERT`).
  - **Medallion / Layered Architecture**: **Bronze (Raw)** -> **Silver (Cleaned/Deduplicated)** -> **Gold (Business KPIs & Star Schema)**.

| Dimension | ETL | ELT |
| --- | --- | --- |
| Order of steps | Transform *before* loading | Load raw first, transform in SQL |
| Raw data retained? | Usually no (only transformed) | Yes (Bronze / Raw layer) |
| Primary transform tool | Python, Spark, Airflow workers | Cloud Warehouse SQL / dbt |
| Best for | PII redaction, legacy warehouses | Modern analytics & fast iteration |

## Examples

### 1. Idempotent incremental pipeline with watermark and upsert in Python

```python
warehouse = {
    101: {"order_id": 101, "amount": 500, "updated_at": "2026-12-01"},
    102: {"order_id": 102, "amount": 300, "updated_at": "2026-12-02"},
}
last_watermark = "2026-12-02"

# Incoming source batch (includes an update to 102 and a new order 103)
source_events = [
    {"order_id": 101, "amount": 500, "updated_at": "2026-12-01"},
    {"order_id": 102, "amount": 350, "updated_at": "2026-12-03"},  # updated!
    {"order_id": 103, "amount": 900, "updated_at": "2026-12-03"},  # new!
]

def run_incremental_load(batch, watermark):
    # Extract >= watermark (inclusive window handles boundary ties, upsert ensures idempotency)
    changed = [r for r in batch if r["updated_at"] >= watermark]
    for r in changed:
        warehouse[r["order_id"]] = r
    return max(r["updated_at"] for r in changed)

new_watermark = run_incremental_load(source_events, last_watermark)
# Re-running the exact same batch is idempotent (no duplicate rows)
run_incremental_load(source_events, last_watermark)

print("New watermark:", new_watermark)
print("Warehouse rows:", sorted(warehouse.values(), key=lambda x: x["order_id"]))
```

Expected output:

```text
New watermark: 2026-12-03
Warehouse rows: [{'order_id': 101, 'amount': 500, 'updated_at': '2026-12-01'}, {'order_id': 102, 'amount': 350, 'updated_at': '2026-12-03'}, {'order_id': 103, 'amount': 900, 'updated_at': '2026-12-03'}]
```

## Common mistakes

- **Building non-idempotent `INSERT`-only pipelines**: If a job crashes halfway and retries, it inserts duplicate rows for that day. Always use `MERGE` (`UPSERT`) or delete-partition-then-insert.
- **Using `>` instead of `>=` with a small lookback window on `updated_at`**: Strict `>` can miss late-arriving events or events sharing the exact same second as the watermark.
- **Transforming in place without a Raw/Bronze layer**: If a transformation has a bug, you cannot backfill the fix without re-extracting from the source system.
- **Running heavy `SELECT *` full loads on billion-row tables**: Wastes warehouse credits and locks upstream operational databases.

## Interview questions

1. **What is the key difference between ETL and ELT, and why is ELT more common today?**
   In **ETL**, data is transformed on a separate server *before* loading into the warehouse; in **ELT**, raw data is loaded into a cloud warehouse first and transformed inside it using SQL/dbt. ELT dominates today because cloud storage is cheap and cloud warehouses scale SQL compute effortlessly.
2. **What does "idempotency" mean in a data pipeline, and how do you achieve it?**
   Running the same pipeline step multiple times for the same input produces the exact same output without duplicates. Achieve it via **`MERGE`/`UPSERT`** on primary keys or **partition overwrite** (`DELETE` target date + `INSERT`).
3. **When is a Full Load better than an Incremental Load?**
   For small dimension tables (a few thousand rows) where `TRUNCATE + INSERT` takes seconds, avoids complex watermark/delete tracking, and guarantees 100% sync.
4. **What is a Watermark in an incremental pipeline?**
   A stored checkpoint (such as `max(updated_at)` or `max(id)`) recording the last successfully processed record so the next run only extracts newer changes.
5. **What is the Bronze / Silver / Gold (Medallion) architecture?**
   **Bronze** stores immutable raw data as ingested; **Silver** holds cleaned, typed, deduplicated tables; **Gold** holds business-ready star schemas and aggregated KPI tables for BI.
6. **When would you still choose ETL over ELT?**
   When strict compliance requires **redacting or hashing PII** (like Aadhaar/SSN/card numbers) *before* the data ever lands in the analytics warehouse.

## References

- [Wikipedia: Extract, transform, load](https://en.wikipedia.org/wiki/Extract,_transform,_load)
- [dbt Labs: What is ELT?](https://www.getdbt.com/blog/what-is-elt)
