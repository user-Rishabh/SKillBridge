---
topic_id: py-eda-plotting
skill: Python (Pandas & NumPy)
title: Exploratory Plots with Matplotlib / Seaborn
reference_links:
  - https://matplotlib.org/stable/tutorials/pyplot.html
  - https://seaborn.pydata.org/tutorial/introduction.html
---

## Overview

Before modeling or building executive dashboards, analysts run **Exploratory Data Analysis (EDA)** in Python using **Matplotlib** and **Seaborn** to spot skewed distributions, outliers, missing-data patterns, and feature correlations in seconds.

## Key concepts

- **Matplotlib (`plt`) vs Seaborn (`sns`)**:
  - **Matplotlib**: Low-level, fine-grained plotting library (`fig, ax = plt.subplots()`) controlling every tick, label, and figure size.
  - **Seaborn**: Built on top of Matplotlib; works directly with Pandas DataFrames (`sns.boxplot(data=df, x="dept", y="salary")`) and adds clean statistical defaults.
- **Core EDA Plot Types**:
  - **Histogram / KDE (`sns.histplot(..., kde=True)`)**: Inspect distribution shape (normal vs right-skewed) for a single numeric column.
  - **Box Plot (`sns.boxplot`)**: Spot median, Interquartile Range (`IQR = Q3 - Q1`), and **outliers** (`< Q1 - 1.5*IQR` or `> Q3 + 1.5*IQR`) across categories.
  - **Scatter Plot (`sns.scatterplot`)**: Check linear/non-linear relationships and clusters between two numeric variables (`hue` adds a categorical color dimension).
  - **Correlation Heatmap (`sns.heatmap(df.corr(numeric_only=True), annot=True)`)**: Quickly scan pairwise linear correlations (`-1` to `+1`) across numeric features.
- **Object-Oriented API Best Practice**:
  - Prefer `fig, ax = plt.subplots(figsize=(8, 4))` and pass `ax=ax` to Seaborn functions so multi-panel figures (`subplots(1, 2)`) stay clean and readable.

| EDA Question | Plot Type | Seaborn / Matplotlib Call |
| --- | --- | --- |
| Is `salary` skewed? | Histogram + KDE | `sns.histplot(df["salary"], kde=True)` |
| Which dept has outliers? | Box plot | `sns.boxplot(data=df, x="dept", y="salary")` |
| Do `ad_spend` and `sales` correlate? | Scatter plot | `sns.scatterplot(data=df, x="ad_spend", y="sales")` |
| Which numeric features move together? | Heatmap | `sns.heatmap(df.corr(numeric_only=True), annot=True)` |

## Examples

### 1. Clean multi-panel EDA script in Matplotlib & Seaborn

<!-- norun -->
```python
import matplotlib.pyplot as plt
import seaborn as sns

fig, axes = plt.subplots(1, 2, figsize=(10, 4))
sns.histplot(data=df, x="order_value", kde=True, ax=axes[0])
axes[0].set_title("Order Value Distribution")
sns.boxplot(data=df, x="region", y="order_value", ax=axes[1])
axes[1].set_title("Outliers by Region")
plt.tight_layout()
plt.show()
```

### 2. Computing IQR outlier bounds and Pearson correlation during EDA in Python

```python
import math

values = [10, 12, 13, 15, 16, 18, 19, 45]  # 45 is a potential outlier
s = sorted(values)
q1 = s[len(s) // 4]
q3 = s[(3 * len(s)) // 4]
iqr = q3 - q1
upper_fence = q3 + 1.5 * iqr
outliers = [v for v in s if v > upper_fence]

# Pearson correlation between x and y
x = [1, 2, 3, 4, 5]
y = [2, 4, 5, 4, 5]
mx, my = sum(x) / len(x), sum(y) / len(y)
num = sum((a - mx) * (b - my) for a, b in zip(x, y))
den = math.sqrt(sum((a - mx) ** 2 for a in x) * sum((b - my) ** 2 for b in y))
r = num / den

print(f"Q1={q1}, Q3={q3}, IQR={iqr}, Upper Fence={upper_fence}, Outliers={outliers}")
print(f"Pearson r={r:.3f}")
```

Expected output:

```text
Q1=13, Q3=19, IQR=6, Upper Fence=28.0, Outliers=[45]
Pearson r=0.775
```

## Common mistakes

- **Running `df.corr()` without `numeric_only=True`**: In Pandas 2.x+, calling `df.corr()` on a DataFrame containing string columns raises a `ValueError` unless you pass `numeric_only=True`.
- **Mistaking correlation (`r`) in a heatmap for causation**: Two variables can correlate strongly due to a confounding factor (e.g., seasonality driving both ice cream sales and drownings).
- **Using a correlation heatmap for non-linear relationships**: Pearson `r` measures *linear* correlation only; a U-shaped curve can have `r ≈ 0` even when `y = x^2` is deterministic—always check a scatter plot too.
- **Overlapping axis labels and clipped titles**: Forgetting `plt.tight_layout()` or rotating long x-tick labels (`plt.xticks(rotation=45)`) makes notebook charts unreadable.

## Interview questions

1. **How does a Box Plot identify outliers mathematically?**
   Points falling below `Q1 - 1.5 * IQR` or above `Q3 + 1.5 * IQR` (where `IQR = Q3 - Q1`) are plotted individually as outliers outside the whiskers.
2. **When should you use Seaborn instead of raw Matplotlib?**
   Use Seaborn for quick statistical EDA directly from Pandas DataFrames (box plots, violin plots, pairplots, heatmaps), and drop down to Matplotlib's `fig, ax` API for fine-grained layout and annotation control.
3. **Why should you inspect a scatter plot even after checking a correlation heatmap?**
   Pearson correlation only detects *linear* relationships; a scatter plot reveals non-linear curves, clusters, and single extreme outliers that can artificially inflate or deflate `r`.
4. **What does `hue="segment"` do in Seaborn's `scatterplot` or `histplot`?**
   It color-codes data points or bars by the categorical `segment` column and automatically generates a legend, letting you compare distributions or relationships across groups.
5. **What is the difference between a Histogram and a KDE (Kernel Density Estimate) curve?**
   A Histogram groups data into discrete bins and counts frequencies, while a KDE draws a smooth continuous probability density curve estimating the underlying distribution.
6. **Why does `df.corr()` fail on mixed-type DataFrames in newer Pandas versions, and how do you fix it?**
   Pandas 2.0+ no longer silently drops non-numeric columns; pass `df.corr(numeric_only=True)` or select numeric columns first (`df.select_dtypes("number").corr()`).

## References

- [Matplotlib Tutorials: Pyplot tutorial](https://matplotlib.org/stable/tutorials/pyplot.html)
- [Seaborn Documentation: An introduction to seaborn](https://seaborn.pydata.org/tutorial/introduction.html)
