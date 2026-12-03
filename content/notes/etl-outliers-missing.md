---
topic_id: etl-outliers-missing
skill: Data Cleaning & ETL Concepts
title: Outlier Detection & Missing Data Rules
reference_links:
  - https://en.wikipedia.org/wiki/Outlier
  - https://scikit-learn.org/stable/modules/impute.html
---

## Overview

Outliers and missing values can either be **data-entry errors** (like a negative age `-5` or a `₹99,999,999` test order) or **genuine rare events** (like a legitimate enterprise contract). Deciding when to **drop, cap (winsorize), impute, or flag** anomalous records without biasing your analysis is a core data engineering and analytics interview topic.

## Key concepts

- **Types of Missingness**:
  - **MCAR (Missing Completely at Random)**: Missingness has no pattern (e.g., random sensor packet drop)—safe to drop if `< 5%`.
  - **MAR (Missing at Random)**: Missingness depends on another observed column (e.g., older users skip a social-handle field).
  - **MNAR (Missing Not at Random)**: Missingness depends on the unobserved value itself (e.g., high-income users refuse to disclose income)—dropping these rows **biases** averages downward!
- **Missing Data Rules**:
  - **Drop** only when a primary key is missing or MCAR rate is tiny (`< 5%`).
  - **Impute** using **median** for skewed numeric data, **mode / `"Unknown"`** for categories, or **group-level median** (e.g., median salary *per job role*).
  - **Missing Indicator Flag (`is_income_missing = 1`)**: Preserves the signal when missingness itself is predictive.
- **Outlier Detection Methods**:
  - **Domain / Sanity Rules**: Hard bounds (`age < 0` or `age > 120`, `price < 0`) are invalid data—quarantine or drop.
  - **IQR Rule**: Flag values `< Q1 - 1.5 * IQR` or `> Q3 + 1.5 * IQR` (works well on skewed distributions).
  - **Z-Score (`|z| > 3`)**: Flag values > 3 standard deviations from the mean (only reliable for roughly normal distributions).
- **Handling Outliers**:
  - **Winsorization (Capping)**: Cap extreme values at the 1st/99th percentile (`p1` / `p99`) for ML features while keeping raw values in a separate audit column.
  - **Flagging (`is_outlier = True`)**: Keep legitimate whale orders in revenue totals, but exclude them when modeling typical user behavior.

| Scenario | Recommended Action | Why |
| --- | --- | --- |
| `order_amount < 0` (data bug) | Quarantine / drop | Violates domain validity |
| Legitimate `$50,000` B2B order | Keep & flag (`is_enterprise`) | Removing it understates total revenue |
| Skewed `delivery_time` nulls | Impute with **group median** | Resists tail outliers |
| Income missing for high earners | Impute + add `is_missing` flag | Prevents MNAR downward bias |

## Examples

### 1. Detecting IQR outliers, applying Winsorization, and flagging domain errors in Python

```python
deliveries = [18, 20, 22, 24, 25, 26, 28, 30, 120, -5]  # -5 invalid, 120 extreme delay

# 1. Domain rule: quarantine invalid negative values
valid = sorted(x for x in deliveries if x >= 0)
invalid = [x for x in deliveries if x < 0]

# 2. IQR bounds on valid values
n = len(valid)
q1 = valid[n // 4]
q3 = valid[(3 * n) // 4]
iqr = q3 - q1
upper_fence = q3 + 1.5 * iqr

outliers = [x for x in valid if x > upper_fence]
winsorized = [min(x, upper_fence) for x in valid]

print("Quarantined invalid:", invalid)
print(f"Q1={q1}, Q3={q3}, Upper Fence={upper_fence}, Outliers={outliers}")
print("Mean raw valid:", round(sum(valid) / len(valid), 2))
print("Mean winsorized:", round(sum(winsorized) / len(winsorized), 2))
```

Expected output:

```text
Quarantined invalid: [-5]
Q1=22, Q3=28, Upper Fence=37.0, Outliers=[120]
Mean raw valid: 34.78
Mean winsorized: 25.56
```

## Common mistakes

- **Blindly deleting all statistical outliers**: Dropping legitimate high-value customers from a revenue table understates company revenue; distinguish *errors* from *real extremes*.
- **Dropping rows with MNAR missingness**: Removing survey respondents who skipped `income` biases your average income estimate.
- **Using Z-scores on heavily skewed data**: Extreme outliers inflate both the mean and standard deviation, masking other outliers (*masking effect*); use **IQR** or **MAD** (Median Absolute Deviation) instead.
- **Imputing before train/test split in ML**: Computing the global median on the entire dataset leaks test-set statistics into training (*data leakage*); fit imputers on training data only.

## Interview questions

1. **How do you decide whether to delete, cap, or keep an outlier?**
   First check domain validity: impossible values (e.g., negative age) are data bugs and should be dropped or quarantined. Legitimate extremes (e.g., whale purchases) should be **kept** for financial totals, and **flagged or winsorized** when analyzing typical user behavior or training sensitive models.
2. **Why is the IQR method often better than Z-score (`|z| > 3`) for outlier detection?**
   Z-score relies on mean and standard deviation, both of which are distorted by extreme outliers and assume symmetry; IQR uses median-based quartiles and handles skewed data robustly.
3. **What is the difference between MCAR and MNAR missing data?**
   **MCAR** means missingness is purely random and unrelated to any variable, whereas **MNAR** means missingness depends on the missing value itself (e.g., sickest patients dropping out of a study), which introduces bias if rows are simply deleted.
4. **What is Winsorization?**
   Replacing extreme values beyond a chosen threshold (such as the 1st and 99th percentiles or IQR fences) with the boundary value itself rather than deleting the rows.
5. **When should you use group-level imputation instead of a global median?**
   When the missing feature varies strongly by segment (e.g., imputing missing `salary` using the median salary of that employee's `role` and `level` rather than the company-wide median).
6. **Why should you never fit a mean/median imputer on the full dataset before splitting into train and test sets?**
   Because test-set values would influence the imputed training values, causing **data leakage** and overly optimistic validation metrics.

## References

- [Wikipedia: Outlier](https://en.wikipedia.org/wiki/Outlier)
- [scikit-learn: Imputation of missing values](https://scikit-learn.org/stable/modules/impute.html)
