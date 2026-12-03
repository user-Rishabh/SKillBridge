---
topic_id: etl-dirty-data-patterns
skill: Data Cleaning & ETL Concepts
title: Standardizing Formats, Dates & Strings
reference_links:
  - https://en.wikipedia.org/wiki/ISO_8601
  - https://pandas.pydata.org/docs/reference/api/pandas.to_datetime.html
---

## Overview

Raw operational data comes from web forms, third-party APIs, and regional spreadsheets—meaning dates arrive in mixed formats (`03/12/2026` vs `12-03-2026`), timestamps lack timezones, currencies include symbols (`₹1,250.00`), and category names have inconsistent casing (`"bengaluru"`, `"Bengaluru "`, `"BLR"`). Standardizing these formats early in an ETL pipeline prevents broken joins and miscounted KPIs.

## Key concepts

- **Dates & Timezones (ISO 8601 + UTC)**:
  - Store and process timestamps in **UTC** using **ISO 8601** (`YYYY-MM-DDTHH:MM:SSZ`) inside analytical tables, converting to local timezones (e.g., `Asia/Kolkata`) only in the presentation layer.
  - Watch out for **US (`MM/DD/YYYY`) vs IN/UK (`DD/MM/YYYY`)** ambiguity—always specify explicit format strings (`%d/%m/%Y`) rather than letting parsers guess.
- **String Normalization**:
  - Strip leading/trailing whitespace (`TRIM`), collapse repeated internal spaces, and apply canonical casing (`LOWER` for emails/SKUs, `INITCAP`/`Title` for display names).
  - Map synonymous labels (`"IN"`, `"Ind"`, `"India"` -> `"India"`) using a **reference lookup / mapping dictionary**.
- **Numeric & Currency Cleanup**:
  - Strip currency symbols (`₹`, `$`), thousand separators (`,`), and trailing `%` signs before casting to `DECIMAL`/`FLOAT` (avoid `FLOAT` for exact financial accounting—use `NUMERIC`/`DECIMAL` or integer minor units like paise/cents).
- **Encoding & Special Characters**:
  - Standardize text ingestion to **UTF-8** so accented names and currency symbols don't turn into garbled characters (`mojibake`).

| Dirty Pattern | Risk If Uncleaned | Standard Clean Form |
| --- | --- | --- |
| `"03/04/2026"` vs `"2026-04-03"` | Wrong month/day swaps | ISO 8601 `2026-04-03` (UTC) |
| `" AnIl@Mail.com "` | Duplicate user accounts | `"anil@mail.com"` (trimmed, lowercase) |
| `"₹1,499.50"` | Fails `SUM()` / casts as string | `1499.50` (`DECIMAL(10,2)`) |
| `"BLR"` / `"Bangalore"` / `"Bengaluru"` | Splits city revenue across 3 rows | Canonical `"Bengaluru"` via mapping |

## Examples

### 1. Normalizing mixed dates, currencies, and city aliases in Python

```python
from datetime import datetime, timezone

CITY_MAP = {"blr": "Bengaluru", "bangalore": "Bengaluru", "bengaluru": "Bengaluru", "hyd": "Hyderabad"}

def clean_record(raw):
    # Normalize email & city
    email = raw["email"].strip().lower()
    city_key = " ".join(raw["city"].split()).lower()
    city = CITY_MAP.get(city_key, city_key.title())

    # Parse explicit date format and attach UTC
    dt = datetime.strptime(raw["date"].strip(), "%d-%m-%Y").replace(tzinfo=timezone.utc)

    # Strip currency symbol and commas
    amount = float(raw["amount"].replace("₹", "").replace(",", "").strip())
    return {"email": email, "city": city, "date_utc": dt.strftime("%Y-%m-%d"), "amount": amount}

samples = [
    {"email": " Asha@Shop.IN ", "city": "  BLR ", "date": "03-12-2026", "amount": "₹1,250.50"},
    {"email": "ravi@shop.in", "city": "Bangalore", "date": "04-12-2026", "amount": "₹800"},
]

for row in samples:
    print(clean_record(row))
```

Expected output:

```text
{'email': 'asha@shop.in', 'city': 'Bengaluru', 'date_utc': '2026-12-03', 'amount': 1250.5}
{'email': 'ravi@shop.in', 'city': 'Bengaluru', 'date_utc': '2026-12-04', 'amount': 800.0}
```

## Common mistakes

- **Letting date parsers auto-detect ambiguous dates**: `"04/05/2026"` may parse as April 5 in one file and May 4 in another unless an explicit format (`%d/%m/%Y`) is enforced.
- **Mixing local timezones in a single `timestamp` column**: Joining a UTC server log with an IST payment log shifts daily order counts around midnight unless both are normalized to UTC.
- **Using floating-point (`FLOAT`) for money**: Binary floats introduce rounding drift (`0.1 + 0.2 = 0.30000000000000004`); store exact decimals (`DECIMAL(12,2)`) or integer cents/paise.
- **Cleaning only in BI dashboards instead of upstream ETL**: Repeating ad-hoc `TRIM`/`REPLACE` logic in every dashboard leads to inconsistent definitions across teams.

## Interview questions

1. **Why should analytical pipelines store timestamps in UTC and convert to local time only at display?**
   UTC has no Daylight Saving Time jumps and gives a single consistent timeline across global servers and payment gateways, preventing duplicate or missing hours during joins.
2. **How do you handle a column with both `"03/12/2026"` and `"2026-12-03"` strings?**
   Try explicit format patterns in priority order (based on known source locale), log/quarantine unparseable rows, and output standardized **ISO 8601** (`YYYY-MM-DD`) strings or `DATE` types.
3. **Why is `DECIMAL` (or integer minor units) preferred over `FLOAT` for financial amounts?**
   IEEE 754 floats cannot represent base-10 fractions like `0.10` exactly, causing penny rounding errors in financial aggregations; `DECIMAL` stores exact base-10 digits.
4. **How do you standardize messy categorical values like `"BLR"`, `"Bangalore"`, and `"bengaluru "`?**
   Trim whitespace, lowercase the string, and map variants to a canonical value using a version-controlled lookup/mapping table (with a fallback alert for unmapped values).
5. **What is `mojibake`, and how do you prevent it during CSV ingestion?**
   Garbled characters caused by reading a file with the wrong character encoding (e.g., UTF-8 bytes decoded as Latin-1); prevent it by enforcing `encoding="utf-8"` consistently across extract and load steps.
6. **Why should string keys like `email` or `sku` be trimmed and lowercased before joining?**
   Database and Pandas joins are exact; `"user@x.com "` and `"User@X.com"` fail to match unless normalized identically on both sides.

## References

- [Wikipedia: ISO 8601](https://en.wikipedia.org/wiki/ISO_8601)
- [Pandas Documentation: pandas.to_datetime](https://pandas.pydata.org/docs/reference/api/pandas.to_datetime.html)
