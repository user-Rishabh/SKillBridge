---
topic_id: stats-ab-testing-design
skill: Statistics & A/B Testing Basics
title: A/B Test Setup & Pitfalls
reference_links:
  - https://www.evanmiller.org/how-not-to-run-an-ab-test.html
  - https://en.wikipedia.org/wiki/A/B_testing
---

## Overview

Knowing how to compute a p-value is only half the job—real-world **A/B tests** fail far more often due to flawed experimental design than bad math. Product and data science interviews heavily test whether you can define **OEC & guardrail metrics**, compute **sample size**, and spot **peeking**, **novelty effects**, and **network interference**.

## Key concepts

- **Step-by-Step Experiment Design**:
  1. **Hypothesis & Primary Metric (OEC)**: Define one primary Overall Evaluation Criterion (e.g., *checkout conversion rate*) plus **Guardrail Metrics** (e.g., *page load latency*, *refund rate*, *crash rate*) to ensure gains don't break core UX.
  2. **Randomization Unit**: Usually **User ID** (consistent experience across sessions), or **Cluster/Geo** when network effects exist (e.g., rideshare pricing).
  3. **Sample Size & Duration**: Pre-compute $n$ per variant from baseline conversion $p$, **MDE** (Minimum Detectable Effect), $\alpha = 0.05$, and Power $= 80\%$, and run for at least **1–2 full weekly cycles** to capture weekday/weekend seasonality.
- **Classic A/B Testing Pitfalls**:
  - **Peeking / Optional Stopping**: Checking $p$-values daily and stopping as soon as $p < 0.05$ inflates the true false-positive rate from 5% to 20–30%+ (unless using sequential testing).
  - **Sample Ratio Mismatch (SRM)**: If a 50/50 split lands at 52/48, a bug (bot filtering, redirect drop-off, or broken logging) invalidated randomization—**never trust results when SRM fails**.
  - **Novelty / Primacy Effects**: Existing users click a shiny new button out of curiosity (temporary spike) or resist a relocated button (temporary dip) before stabilizing.
  - **Simpson's Paradox**: Combined overall lift reverses inside every subgroup when variant traffic shares differ across segments (e.g., mobile vs desktop).

| Pitfall | Symptom | Mitigation |
| --- | --- | --- |
| Peeking early | $p < 0.05$ on day 2, fades by day 7 | Fix sample size upfront or use sequential testing |
| Sample Ratio Mismatch | 50/50 split shows 51.5/48.5 | Run Chi-Square SRM check before reading KPIs |
| Novelty effect | High lift on day 1 that decays | Segment new vs returning users; run 2+ weeks |
| Network interference | Control users affected by treatment | Use cluster/geo randomization |

## Examples

### 1. Sample size estimation and SRM (Sample Ratio Mismatch) check in Python

```python
import math

def approx_sample_size_per_variant(p_base, mde_abs, z_alpha=1.96, z_beta=0.84):
    p2 = p_base + mde_abs
    pooled_var = p_base * (1 - p_base) + p2 * (1 - p2)
    return math.ceil(((z_alpha + z_beta) ** 2 * pooled_var) / (mde_abs ** 2))

# Baseline conversion = 5%, want to detect +0.5% absolute lift (5.0% -> 5.5%)
n_needed = approx_sample_size_per_variant(0.05, 0.005)
print("Required users per variant:", n_needed)

# SRM check for expected 50/50 split on 20,000 users (observed: 10,300 vs 9,700)
obs_a, obs_b = 10300, 9700
exp = (obs_a + obs_b) / 2
chi2 = ((obs_a - exp) ** 2) / exp + ((obs_b - exp) ** 2) / exp
print(f"SRM Chi-Square = {chi2:.2f} (> 10.83 means p < 0.001 -> SRM ALERT!)")
```

Expected output:

```text
Required users per variant: 31130
SRM Chi-Square = 18.00 (> 10.83 means p < 0.001 -> SRM ALERT!)
```

## Common mistakes

- **Stopping an experiment as soon as it crosses $p < 0.05$**: Repeated peeking inflates false positives; commit to the pre-calculated sample size and full-week duration.
- **Randomizing by pageview instead of user ID on a multi-step funnel**: Causes the same user to flip between Control and Variant across refreshes, corrupting attribution.
- **Ignoring Guardrail Metrics**: Shipping a click-bait title that raises CTR +8% while increasing bounce rate +15% harms long-term retention.
- **Running tests during anomalous holidays only**: Black Friday behavior rarely generalizes to normal weeks.

## Interview questions

1. **Why is "peeking" at A/B test results and stopping early dangerous?**
   Repeatedly checking significance and stopping as soon as $p < 0.05$ inflates the Type I error rate well above 5% (often 20–30%). Always run until the pre-computed sample size is reached, or use sequential testing methods.
2. **What is Sample Ratio Mismatch (SRM), and what should you do if you detect it?**
   SRM occurs when observed traffic proportions deviate significantly from the intended split (e.g., 52/48 instead of 50/50). Stop and debug instrumentation, bot filtering, or redirect latency—never ship based on SRM-compromised data.
3. **Why should an A/B test run for at least 1–2 full weeks even if you hit your sample size in 2 days?**
   To capture full weekday/weekend behavioral cycles and let short-term **novelty effects** settle.
4. **What are Guardrail Metrics? Give two examples.**
   Metrics you monitor to ensure a winning primary metric doesn't cause unacceptable side effects—such as **page load latency**, **crash rate**, **unsubscribe rate**, or **refund rate**.
5. **What is the difference between User-level randomization and Cluster randomization?**
   User-level assigns each individual user independently; Cluster randomization assigns entire cities, schools, or social groups together to prevent **network interference / spillover** between Control and Treatment.
6. **How do you handle a metric where Treatment wins on Mobile and loses on Desktop, or vice versa?**
   Check for **Simpson's Paradox** (unequal traffic splits across segments) and evaluate whether to ship selectively by platform or investigate platform-specific UX bugs.

## References

- [Evan Miller: How Not To Run an A/B Test](https://www.evanmiller.org/how-not-to-run-an-ab-test.html)
- [Wikipedia: A/B testing](https://en.wikipedia.org/wiki/A/B_testing)
