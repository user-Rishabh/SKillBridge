---
topic_id: excel-cleaning-shortcuts
skill: Excel & Spreadsheets
title: Data Cleaning & Text Functions
reference_links:
  - https://support.microsoft.com/en-us/office/trim-function-410388fa-c5df-49c6-b16c-9e5630b479f9
  - https://support.microsoft.com/en-us/office/textsplit-function-b1ca414e-4c21-4ca0-b1b7-bdecace8a6e7
  - https://support.microsoft.com/en-us/office/find-and-remove-duplicates-00e35bea-b46a-4d5d-b28e-66a552dc138d
---

## Overview

Real-world CSV exports from CRMs and ERPs arrive with trailing spaces, inconsistent casing, combined `"City, State"` strings, and duplicate records. Before any lookup or Pivot Table works reliably, analysts must standardize the raw sheet using **text functions**, **deduplication**, and **keyboard shortcuts** that save hours of manual work.

## Key concepts

- **Whitespace & Non-Printing Cleanup**:
  - `TRIM(text)` removes leading, trailing, and repeated internal spaces (leaving single spaces between words).
  - `CLEAN(text)` strips non-printing control characters (ASCII 0–31) often introduced by web/PDF copy-pastes.
- **Case Normalization**:
  - `PROPER(text)` capitalizes each word (`"john doe"` -> `"John Doe"`), `UPPER(text)` and `LOWER(text)` standardize codes and emails.
- **Splitting & Extracting Text**:
  - `LEFT(text, n)`, `RIGHT(text, n)`, `MID(text, start, n)` extract fixed-position substrings, often paired with `FIND` (case-sensitive) or `SEARCH` (case-insensitive).
  - `TEXTSPLIT(text, col_delimiter)` (Excel 365) splits delimited strings dynamically; **Data -> Text to Columns** does the same in place for legacy Excel.
- **Deduplication & Date/Number Fixes**:
  - **Data -> Remove Duplicates** deletes duplicate rows based on selected key columns (keeping the first occurrence).
  - `VALUE(text)` or **Text to Columns -> Finish** converts numbers-stored-as-text back into true numeric values.
- **Essential Navigation & Selection Shortcuts**:
  - `Ctrl + Arrow`: Jump to the edge of a data region.
  - `Ctrl + Shift + Arrow`: Select to the edge of a data region.
  - `Ctrl + T`: Convert range to an Excel Table; `Ctrl + D`: Fill down; `F4`: Toggle absolute `$` references.

| Function / Tool | Purpose | Example |
| --- | --- | --- |
| `TRIM` | Remove extra spaces | `=TRIM("  Anil   Sharma ")` -> `"Anil Sharma"` |
| `TEXTSPLIT` | Split by delimiter | `=TEXTSPLIT("BLR,KA", ",")` -> `BLR \| KA` |
| `LEFT` + `FIND` | Extract before delimiter | `=LEFT(A2, FIND("@", A2)-1)` |
| `Remove Duplicates` | Deduplicate by key columns | Keeps first matching row |

## Examples

### 1. Standardizing messy CRM records in Excel

```excel
=PROPER(TRIM(CLEAN(A2)))
=LOWER(TRIM(B2))
=LEFT(B2, FIND("@", B2) - 1)
=TEXTSPLIT(C2, ", ")
```

### 2. Cleaning, splitting, and deduplicating records in Python

```python
raw_rows = [
    ("  asha   nair ", "ASHA@Example.com ", "Bengaluru, KA"),
    ("ravi kumar", "ravi@example.com", "Pune, MH"),
    ("  Asha Nair", "asha@example.com", "Bengaluru, KA"),
]

seen_emails = set()
cleaned = []
for raw_name, raw_email, raw_loc in raw_rows:
    name = " ".join(raw_name.split()).title()
    email = raw_email.strip().lower()
    if email in seen_emails:
        continue
    seen_emails.add(email)
    city, state = [part.strip() for part in raw_loc.split(",")]
    cleaned.append({"name": name, "email": email, "city": city, "state": state})

for item in cleaned:
    print(item)
```

Expected output:

```text
{'name': 'Asha Nair', 'email': 'asha@example.com', 'city': 'Bengaluru', 'state': 'KA'}
{'name': 'Ravi Kumar', 'email': 'ravi@example.com', 'city': 'Pune', 'state': 'MH'}
```

## Common mistakes

- **Running `VLOOKUP` before `TRIM`**: Invisible trailing spaces (`"E101 "`) cause `#N/A` mismatches that look identical on screen.
- **Forgetting `Paste Values` (`Ctrl + Alt + V -> V`) after cleaning**: Leaving `=TRIM(A2)` formulas in place while deleting column `A` produces `#REF!` errors.
- **Using `Remove Duplicates` with all columns checked vs key columns only**: Checking all columns fails to deduplicate a customer whose `Updated_At` timestamp differs; check only the unique key column (e.g., `Email`).
- **Confusing `FIND` and `SEARCH`**: `FIND` is case-sensitive and does not support wildcards, while `SEARCH` is case-insensitive and supports `*` and `?`.

## Interview questions

1. **What is the difference between `TRIM` and `CLEAN`?**
   `TRIM` removes extra spaces (leading, trailing, and repeated internal spaces), while `CLEAN` removes non-printing control characters (ASCII 0–31).
2. **How do you extract the username before `@` from an email address in Excel?**
   Combine `LEFT` and `FIND`: `=LEFT(A2, FIND("@", A2) - 1)`.
3. **What happens if you delete the original messy column right after writing `=TRIM(A2)` in column B?**
   Column B breaks with `#REF!`; you must first copy column B and **Paste Special -> Values** before deleting column A.
4. **How does `Remove Duplicates` decide which duplicate row to keep?**
   It keeps the **first** occurrence from top to bottom and deletes subsequent rows matching the selected key columns.
5. **How do you quickly convert a column of numbers stored as text (green triangle warning) into real numbers?**
   Use `VALUE()`, multiply by `1` via Paste Special, or run **Data -> Text to Columns -> Finish**.
6. **Which keyboard shortcut selects an entire contiguous column of data down to the last non-blank row?**
   `Ctrl + Shift + Down Arrow` (and `Ctrl + T` converts the selected dataset into a structured Table).

## References

- [Microsoft Support: TRIM function](https://support.microsoft.com/en-us/office/trim-function-410388fa-c5df-49c6-b16c-9e5630b479f9)
- [Microsoft Support: TEXTSPLIT function](https://support.microsoft.com/en-us/office/textsplit-function-b1ca414e-4c21-4ca0-b1b7-bdecace8a6e7)
- [Microsoft Support: Find and remove duplicates](https://support.microsoft.com/en-us/office/find-and-remove-duplicates-00e35bea-b46a-4d5d-b28e-66a552dc138d)
