---
topic_id: stats-descriptive
skill: Statistics & A/B Testing Basics
title: Mean, Median, Variance & Percentiles
reference_links:
  - https://numpy.org/doc/stable/reference/routines.statistics.html
  - https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.describe.html
---

## Overview

Before running any hypothesis test or building a dashboard KPI, analysts must summarize a dataset's **central tendency** and **spread** accurately. In product and data analyst interviews, you are routinely asked why **mean** misleads on skewed metrics (like salaries, session durations, or order values) and when to report **median**, **IQR**, or **p95/p99 latency**.

## Key concepts

- **Measures of Central Tendency**:
  - **Mean ($\bar{x}$)**: Sum of values divided by count. Sensitive to extreme outliers (a single billionaire raises the average income of a room).
  - **Median (50th percentile / $Q_2$)**: Middle value when sorted. Robust to outliers and right-skewed distributions.
  - **Mode**: Most frequent value; useful for categorical data (e.g., most common payment method).
- **Measures of Spread (Dispersion)**:
  - **Variance ($\sigma^2$ or $s^2$)**: Average squared deviation from the mean (uses $n - 1$ in the denominator for **sample variance**, known as Bessel's correction).
  - **Standard Deviation ($\sigma$ or $s$)**: Square root of variance, expressed in the original units.
  - **Interquartile Range ($\text{IQR} = Q_3 - Q_1$)**: Spread of the middle 50% of observations; immune to extreme tails.
- **Percentiles & Tail Metrics**:
  - The $k$-th percentile is the value below which $k\%$ of observations fall (`p50` = median, `p95`, `p99`).
  - Engineering SLAs and checkout latency use `p95`/`p99` because averages hide slow tail experiences affecting 1–5% of users.

| Distribution Shape | Mean vs Median | Recommended Summary |
| --- | --- | --- |
| Symmetric (e.g., heights) | $\text{Mean} \approx \text{Median}$ | Mean + Standard Deviation |
| Right-skewed (e.g., salaries, cart size) | $\text{Mean} > \text{Median}$ | Median + IQR (and `p90`/`p95`) |
| Left-skewed (e.g., easy exam scores) | $\text{Mean} < \text{Median}$ | Median + IQR |

## Examples

### 1. Comparing mean vs median and computing sample std, IQR, and p95 in Python

```python
import math

order_values = [12, 15, 18, 20, 22, 24, 25, 28, 30, 450]  # 450 is a whale order
n = len(order_values)
sorted_vals = sorted(order_values)

mean_val = sum(sorted_vals) / n
median_val = (sorted_vals[n // 2 - 1] + sorted_vals[n // 2]) / 2

# Sample variance & standard deviation (n - 1 denominator)
sample_var = sum((x - mean_val) ** 2 for x in sorted_vals) / (n - 1)
sample_std = math.sqrt(sample_var)

q1 = sorted_vals[n // 4]
q3 = sorted_vals[(3 * n) // 4]
iqr = q3 - q1

print(f"Mean: {mean_val:.2f} vs Median: {median_val:.2f}")
print(f"Sample Std Dev: {sample_std:.2f} vs IQR: {iqr}")
```

Expected output:

```text
Mean: 64.40 vs Median: 23.00
Sample Std Dev: 135.58 vs IQR: 10
```

## Common mistakes

- **Reporting mean order value or salary on skewed data**: A single `$450` whale order inflated the mean above from `$23` to `$64.40`, misrepresenting a typical customer.
- **Dividing by $n$ instead of $n - 1$ for sample variance**: Population variance divides by $N$, whereas sample variance divides by $n - 1$ to remain an unbiased estimator.
- **Averaging pre-aggregated percentages or medians**: The average of regional medians is *not* the global median; always recompute percentiles from raw observations.
- **Using Standard Deviation alone to flag outliers on skewed data**: $\text{Mean} \pm 2\sigma$ assumes symmetry; use `IQR` fences ($Q_1 - 1.5\cdot\text{IQR}$, $Q_3 + 1.5\cdot\text{IQR}$) for skewed metrics.

## Interview questions

1. **Why is the median preferred over the mean for reporting user income or order value?**
   Income and order values are typically right-skewed with high-value outliers; the mean gets pulled upward by extreme values, whereas the median reflects the typical user.
2. **If a distribution is right-skewed, is the mean greater than or less than the median?**
   The mean is **greater** than the median because the long right tail pulls the arithmetic average upward.
3. **Why does sample variance divide by $n - 1$ instead of $n$?**
   Known as **Bessel's correction**, dividing by $n - 1$ (degrees of freedom) corrects the downward bias caused by measuring deviations around the *sample* mean rather than the true population mean.
4. **Why do backend and product teams track `p95` or `p99` latency instead of average latency?**
   Average latency hides tail slowness; `p95` guarantees that 95% of requests are faster than that threshold, protecting user experience for the slowest 5%.
5. **What is the Interquartile Range (IQR), and how is it used to detect outliers?**
   $\text{IQR} = Q_3 - Q_1$ measures the middle 50% spread; values below $Q_1 - 1.5\cdot\text{IQR}$ or above $Q_3 + 1.5\cdot\text{IQR}$ are standard box-plot outliers.
6. **When is the mean actually better than the median?**
   When the data is roughly symmetric without extreme outliers, or when total volume matters (e.g., $\text{Total Revenue} = N \times \text{Mean Order Value}$).

## References

- [NumPy Documentation: Statistics routines](https://numpy.org/doc/stable/reference/routines.statistics.html)
- [Pandas Documentation: DataFrame.describe](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.describe.html)
