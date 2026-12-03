---
topic_id: stats-hypothesis-testing
skill: Statistics & A/B Testing Basics
title: Hypothesis Testing & p-Values
reference_links:
  - https://docs.scipy.org/doc/scipy/reference/stats.html
  - https://en.wikipedia.org/wiki/P-value
---

## Overview

Hypothesis testing gives product and data teams a formal framework to decide whether an observed difference (e.g., *"checkout variant B converted at 5.4% vs 4.8% in control"*) is a **real signal** or just **random sampling noise**. Understanding **null/alternative hypotheses**, **p-values**, and **Type I vs Type II errors** is mandatory in almost every analytics interview.

## Key concepts

- **Null ($H_0$) vs Alternative ($H_1$) Hypothesis**:
  - **$H_0$**: Status quo — no true difference between groups ($\mu_B - \mu_A = 0$).
  - **$H_1$**: True effect exists ($\mu_B - \mu_A \neq 0$ for a **two-tailed** test; always prefer two-tailed tests in product A/B testing to catch regressions too).
- **The p-Value**:
  - Probability of observing a result at least as extreme as the sample data, **assuming $H_0$ is true**.
  - If $p < \alpha$ (commonly $\alpha = 0.05$), we **reject $H_0$** ("statistically significant").
  - **Crucial**: A p-value is *not* the probability that $H_0$ is true!
- **Type I vs Type II Errors & Power**:
  - **Type I Error ($\alpha$, False Positive)**: Rejecting $H_0$ when there is actually no effect (shipping a useless change).
  - **Type II Error ($\beta$, False Negative)**: Failing to reject $H_0$ when a real effect exists (missing a winning feature).
  - **Statistical Power ($1 - \beta$, typically 80%)**: Probability of detecting a true effect of size **MDE** (Minimum Detectable Effect) when it exists.
- **Choosing the Right Test**:
  - **Two-sample Z-test / Chi-Square**: Comparing proportions (e.g., conversion rates, CTR).
  - **Welch's t-test**: Comparing continuous means between two groups (doesn't assume equal variances).
  - **Mann-Whitney U**: Non-parametric test for heavily skewed ordinal/continuous data with small $n$.

| Decision \ Reality | $H_0$ True (No Effect) | $H_1$ True (Real Effect) |
| --- | --- | --- |
| **Fail to reject $H_0$** | Correct ($1 - \alpha$) | **Type II Error ($\beta$)** |
| **Reject $H_0$** | **Type I Error ($\alpha$)** | **Correct / Power ($1 - \beta$)** |

## Examples

### 1. Two-proportion Z-test for an A/B conversion experiment in Python

```python
import math

# Control: 480 conversions out of 10,000; Variant: 550 out of 10,000
n_a, conv_a = 10000, 480
n_b, conv_b = 10000, 550

p_a = conv_a / n_a
p_b = conv_b / n_b
p_pool = (conv_a + conv_b) / (n_a + n_b)
se_pool = math.sqrt(p_pool * (1 - p_pool) * (1 / n_a + 1 / n_b))
z_stat = (p_b - p_a) / se_pool

# Two-tailed p-value using normal CDF approximation via math.erf
p_value = 2 * (1 - 0.5 * (1 + math.erf(abs(z_stat) / math.sqrt(2))))

print(f"p_A={p_a:.4f}, p_B={p_b:.4f}, lift={(p_b - p_a)/p_a:.2%}")
print(f"z-stat={z_stat:.3f}, two-tailed p-value={p_value:.4f}")
print("Reject H0 at alpha=0.05?", p_value < 0.05)
```

Expected output:

```text
p_A=0.0480, p_B=0.0550, lift=14.58%
z-stat=2.239, two-tailed p-value=0.0252
Reject H0 at alpha=0.05? True
```

## Common mistakes

- **Saying "p = 0.03 means there is a 97% chance the feature works"**: $p$ is $P(\text{Data} \mid H_0)$, *not* $P(H_0 \mid \text{Data})$.
- **Confusing statistical significance with practical significance**: With 10 million users, a tiny 0.02% lift can give $p < 0.001$ yet generate less revenue than engineering maintenance costs.
- **Using a one-tailed test after seeing positive results**: Switching to one-tailed mid-experiment doubles the false-positive rate in the chosen direction and hides harmful regressions.
- **Running 20 metrics at $\alpha = 0.05$ without correction**: By pure chance, 1 in 20 null metrics will show $p < 0.05$ (multiple testing problem; use Bonferroni or Benjamini-Hochberg FDR).

## Interview questions

1. **How do you define a p-value in plain English?**
   Assuming the null hypothesis is true (there is no real difference), the p-value is the probability of observing a difference at least as extreme as the one in our sample purely due to random chance.
2. **What is the difference between a Type I error and a Type II error?**
   A **Type I error ($\alpha$)** is a false positive (concluding an effect exists when it doesn't), while a **Type II error ($\beta$)** is a false negative (missing a real effect).
3. **What is Statistical Power ($1 - \beta$), and what increases it?**
   Power is the probability of detecting a true effect of a given size; it increases with **larger sample size**, **larger effect size (MDE)**, **lower metric variance**, or a **higher $\alpha$**.
4. **Why is a statistically significant result not always worth shipping?**
   With massive sample sizes, tiny lifts become statistically significant ($p < 0.05$) even when the business impact is too small to justify the engineering or UX cost.
5. **Why should product A/B tests default to two-tailed tests instead of one-tailed tests?**
   Because a feature change can also *hurt* metrics; a two-tailed test detects statistically significant drops as well as gains without inflating false positives.
6. **What is the Multiple Testing Problem?**
   Testing many metrics or segments simultaneously at $\alpha = 0.05$ inflates the family-wise false-positive rate; adjust thresholds using **Bonferroni** ($\alpha / k$) or **FDR** control.

## References

- [SciPy Documentation: Statistical functions (scipy.stats)](https://docs.scipy.org/doc/scipy/reference/stats.html)
- [Wikipedia: p-value](https://en.wikipedia.org/wiki/P-value)
