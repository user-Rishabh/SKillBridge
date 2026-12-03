---
topic_id: stats-distributions-clt
skill: Statistics & A/B Testing Basics
title: Probability, Normal Distribution & CLT
reference_links:
  - https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.norm.html
  - https://en.wikipedia.org/wiki/Central_limit_theorem
---

## Overview

A/B testing and confidence intervals rely on one remarkable mathematical result: the **Central Limit Theorem (CLT)**. Even when individual user metrics (like daily spend or time-on-site) are heavily skewed, the **distribution of sample means** approaches a **Normal Distribution** as sample size grows—allowing us to quantify uncertainty with standard errors and z-scores.

## Key concepts

- **Conditional Probability & Bayes' Rule**:
  - $P(A \mid B) = \frac{P(A \cap B)}{P(B)}$ measures the probability of $A$ given $B$ has already occurred.
  - **Base Rate Fallacy**: A 99% accurate fraud test still yields many false positives if actual fraud happens in only 0.1% of transactions.
- **Normal Distribution & Empirical Rule (68-95-99.7)**:
  - Symmetric bell curve parameterized by mean $\mu$ and standard deviation $\sigma$.
  - ~**68%** of values lie within $\pm 1\sigma$, ~**95%** within $\pm 2\sigma$ ($\pm 1.96\sigma$), and ~**99.7%** within $\pm 3\sigma$.
  - **Z-score**: $z = \frac{x - \mu}{\sigma}$ standardizes any normal value into standard deviations from the mean.
- **Central Limit Theorem (CLT)**:
  - Given i.i.d. samples of size $n$ from *any* distribution with finite variance $\sigma^2$, the sample mean $\bar{X}$ is approximately $\mathcal{N}\left(\mu, \frac{\sigma^2}{n}\right)$ for sufficiently large $n$ (typically $n \ge 30$, larger if heavily skewed).
  - **Standard Error (SE)**: $\text{SE} = \frac{\sigma}{\sqrt{n}}$ — uncertainty shrinks with the **square root** of $n$ (to cut SE in half, you need **4x** the sample size).
- **Confidence Interval (95% CI)**:
  - $\bar{x} \pm 1.96 \cdot \text{SE}$. Across repeated experiments, 95% of such intervals contain the true population parameter $\mu$.

| Concept | Formula | Key Intuition |
| --- | --- | --- |
| Conditional Probability | $P(A \mid B) = \frac{P(A \cap B)}{P(B)}$ | Restricts sample space to event $B$ |
| Z-score | $z = \frac{x - \mu}{\sigma}$ | Distance from mean in $\sigma$ units |
| Standard Error | $\text{SE} = \frac{s}{\sqrt{n}}$ | Spread of the *sample mean* |
| 95% Confidence Interval | $\bar{x} \pm 1.96 \cdot \text{SE}$ | Precision improves as $\sqrt{n}$ |

## Examples

### 1. Demonstrating the Central Limit Theorem and 95% Confidence Interval in Python

```python
import random, math

random.seed(42)
# Heavily skewed exponential-like population: 90% zeros, 10% high spenders
population = [0.0] * 900 + [100.0] * 100  # True mean = 10.0

sample_means = []
sample_size = 100
for _ in range(500):
    samp = random.choices(population, k=sample_size)
    sample_means.append(sum(samp) / sample_size)

est_mean = sum(sample_means) / len(sample_means)
se = math.sqrt(sum((m - est_mean) ** 2 for m in sample_means) / (len(sample_means) - 1))
ci_low, ci_high = est_mean - 1.96 * se, est_mean + 1.96 * se

print(f"True pop mean: 10.00 | Mean of sample means: {est_mean:.2f}")
print(f"Observed SE: {se:.2f} | 95% CI around grand mean: [{ci_low:.2f}, {ci_high:.2f}]")
```

Expected output:

```text
True pop mean: 10.00 | Mean of sample means: 9.89
Observed SE: 3.12 | 95% CI around grand mean: [3.77, 16.01]
```

## Common mistakes

- **Confusing Standard Deviation ($\sigma$) with Standard Error ($\text{SE}$)**: $\sigma$ measures variability among *individual users*; $\text{SE} = \sigma/\sqrt{n}$ measures variability of the *sample mean*.
- **Assuming you need $n=30$ for heavily skewed metrics**: Revenue or whale-driven metrics often need $n \ge 500+$ before the sample mean looks normal.
- **Misinterpreting a 95% Confidence Interval**: It does *not* mean "there is a 95% probability the true parameter is inside this single fixed interval"; it means 95% of intervals constructed this way capture the true parameter.
- **Ignoring Base Rates in Conditional Probability**: Evaluating $P(\text{Fraud} \mid \text{Alert})$ without factoring in how rare fraud is overall leads to overestimating alert precision.

## Interview questions

1. **What does the Central Limit Theorem (CLT) state, and why is it crucial for A/B testing?**
   The CLT states that the distribution of the sample mean approaches a Normal distribution as sample size grows—regardless of the underlying population shape—allowing us to use z-tests, t-tests, and confidence intervals on skewed metrics like revenue.
2. **What is the difference between Standard Deviation and Standard Error?**
   Standard Deviation measures how spread out individual data points are around the mean, whereas Standard Error ($\sigma / \sqrt{n}$) measures how precisely the sample mean estimates the true population mean.
3. **If you want to cut your Confidence Interval width in half, how much more data do you need?**
   **4x** the sample size, because Standard Error shrinks proportionally to $1/\sqrt{n}$.
4. **What is the 68-95-99.7 rule for a Normal distribution?**
   Roughly 68%, 95%, and 99.7% of observations fall within 1, 2, and 3 standard deviations of the mean, respectively.
5. **How do you explain a 95% Confidence Interval to a non-technical stakeholder?**
   If we repeated this experiment 100 times with fresh random samples, about 95 of the resulting intervals would contain the true underlying metric value.
6. **What is the Base Rate Fallacy?**
   Ignoring the prior probability (base rate) of an event when interpreting a test result—for example, assuming a 99% accurate detector means a positive flag is 99% likely to be true when the condition itself occurs in only 0.1% of cases.

## References

- [SciPy Documentation: scipy.stats.norm](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.norm.html)
- [Wikipedia: Central Limit Theorem](https://en.wikipedia.org/wiki/Central_limit_theorem)
