---
topic_id: viz-star-schema-modeling
skill: Data Visualization (Power BI / Tableau)
title: Data Modeling (Fact & Dimension Tables)
reference_links:
  - https://learn.microsoft.com/en-us/power-bi/guidance/star-schema
  - https://help.tableau.com/current/pro/desktop/en-us/relate_tables.htm
---

## Overview

Even the cleanest DAX measure or Tableau calculation fails if the underlying data model is a messy flat table or a web of circular joins. Both Power BI and Tableau perform best on a **Star Schema**—separating **Fact tables** (events and numbers) from **Dimension tables** (descriptive attributes) with clean one-to-many relationships.

## Key concepts

- **Fact Table**:
  - Stores measurable business events or transactions at a defined **grain** (e.g., one row per order line item).
  - Contains **foreign keys** (`date_key`, `product_id`, `customer_id`) and **numeric measures** (`quantity`, `revenue`, `discount`).
  - Narrow and tall (millions of rows, few text columns).
- **Dimension Table**:
  - Stores descriptive context ("who, what, where, when") used for **filtering and grouping** (`Dim_Date`, `Dim_Product`, `Dim_Customer`).
  - Contains a unique **primary key** and rich attributes (`category`, `brand`, `region`, `fiscal_quarter`).
  - Wide and short (hundreds or thousands of rows).
- **Cardinality & Filter Direction**:
  - Standard relationship is **One-to-Many (`1:*`)** from Dimension (`1`) to Fact (`*`).
  - **Single-direction filtering** (`Dimension -> Fact`) keeps filter propagation predictable and avoids ambiguity. Avoid bi-directional (`Both`) cross-filtering unless specifically required for a bridge/many-to-many pattern.
- **Dedicated Date Table (`Dim_Date`)**:
  - Essential for time intelligence (`YoY`, `MTD`, `QTD`)—must contain every calendar date in range with no gaps.
- **Star vs Snowflake Schema**:
  - **Star**: Dimension tables connect directly to the Fact table (faster queries, simpler visuals).
  - **Snowflake**: Dimensions are normalized into sub-dimensions (`Product -> Subcategory -> Category`), adding extra joins.

| Table Type | Example Columns | Role in BI Model | Typical Row Count |
| --- | --- | --- | --- |
| Fact (`Fact_Sales`) | `order_id`, `date_id`, `prod_id`, `amount` | Aggregated in `Values` | Millions |
| Dimension (`Dim_Product`) | `prod_id`, `name`, `category`, `brand` | Used in `Axis`, `Legend`, `Slicers` | Hundreds–Thousands |
| Date (`Dim_Date`) | `date_id`, `year`, `quarter`, `month` | Drives time-intelligence filters | ~365 per year |

## Examples

### 1. Validating Star Schema keys and single-direction filtering in Python

```python
dim_product = {
    "P1": {"name": "Laptop", "category": "Hardware"},
    "P2": {"name": "Mouse", "category": "Accessories"},
}
fact_sales = [
    {"order_id": 101, "prod_id": "P1", "qty": 2, "revenue": 1600},
    {"order_id": 102, "prod_id": "P2", "qty": 5, "revenue": 125},
    {"order_id": 103, "prod_id": "P1", "qty": 1, "revenue": 800},
]

# Verify referential integrity (every fact foreign key exists in dimension)
orphans = [f["order_id"] for f in fact_sales if f["prod_id"] not in dim_product]
print("Orphan fact rows:", orphans)

# Filter Dimension -> Fact (1 -> *)
selected_category = "Hardware"
valid_prod_ids = {pid for pid, attrs in dim_product.items() if attrs["category"] == selected_category}
hardware_rev = sum(f["revenue"] for f in fact_sales if f["prod_id"] in valid_prod_ids)
print(f"Revenue for {selected_category}:", hardware_rev)
```

Expected output:

```text
Orphan fact rows: []
Revenue for Hardware: 2400
```

## Common mistakes

- **Loading one giant denormalized flat table**: Duplicating customer and product names across millions of rows bloats memory, slows refreshes, and breaks multi-fact comparisons (e.g., `Sales` vs `Budget`).
- **Using Many-to-Many or Bi-Directional relationships everywhere**: Creates ambiguous filter paths and subtle double-counting bugs.
- **Relying on auto-date hierarchies instead of a `Dim_Date` table**: Breaks custom fiscal calendars and makes cross-table date filtering (`Orders` vs `Returns`) inconsistent.
- **Missing keys in Dimension tables (orphan rows)**: Causes `(Blank)` entries to appear in slicers and bar charts.

## Interview questions

1. **What is the difference between a Fact table and a Dimension table?**
   A Fact table stores numeric transactional events and foreign keys at a specific grain, while a Dimension table stores unique descriptive attributes used to slice, filter, and group those facts.
2. **Why is a Star Schema preferred over a single flat table in Power BI and Tableau?**
   A Star Schema reduces data redundancy (smaller model size), improves query performance, and lets multiple Fact tables (e.g., `Sales` and `Inventory`) share conformed Dimensions like `Dim_Date`.
3. **What does `1:*` cardinality with single-direction cross-filtering mean?**
   Each key appears once in the Dimension table (`1`) and many times in the Fact table (`*`), and filters flow strictly from the Dimension down to the Fact table.
4. **Why should you avoid enabling Bi-Directional cross-filtering by default?**
   It can introduce circular or ambiguous filter paths in multi-table models and degrade performance; it should only be used intentionally for specific patterns.
5. **What is the "grain" of a Fact table, and why must you define it first?**
   The grain defines what a single row represents (e.g., one order line item vs one daily summary). Mixing grains in one table causes double-counting when aggregating.
6. **Why do you see `(Blank)` in a Power BI slicer or chart?**
   Because the Fact table contains foreign key values that do not exist in the related Dimension table (orphan records) or `NULL` keys.

## References

- [Microsoft Learn: Understand star schema and the importance for Power BI](https://learn.microsoft.com/en-us/power-bi/guidance/star-schema)
- [Tableau Help: Relate Your Data](https://help.tableau.com/current/pro/desktop/en-us/relate_tables.htm)
