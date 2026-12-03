---
topic_id: kpi-retention-churn
skill: Business Metrics & KPIs
title: Retention, Cohorts & Churn Rate
reference_links:
  - https://en.wikipedia.org/wiki/Cohort_analysis
  - https://en.wikipedia.org/wiki/Churn_rate
---

## Overview

Acquiring new users is expensive—if they leave after week one, growth is just a leaky bucket. **Retention** and **Churn** measure whether users actually find ongoing value in your product, and **Cohort Analysis** prevents growing user signups from masking worsening retention among newer users.

## Key concepts

- **Core Retention Metrics**:
  - **N-Day Retention (D1, D7, D30)**: Percentage of users who return and perform a core value action *on* Day $N$ after signup (e.g., D1 = 40%, D7 = 22%, D30 = 14%).
  - **Rolling (Unbounded) Retention**: Percentage of users active on Day $N$ *or any day after*—higher than N-day retention, useful for infrequent products like travel booking.
  - **DAU / MAU (Stickiness Ratio)**: $\frac{\text{Daily Active Users}}{\text{Monthly Active Users}}$ — measures how many days per month an average user engages (e.g., 50% DAU/MAU $\approx 15$ days/month).
- **Churn Rate**:
  - **Logo (Customer) Churn**: $\frac{\text{Customers Lost in Period}}{\text{Customers at Start of Period}} \times 100$.
  - **Net Revenue Retention (NRR)**: $\frac{\text{Starting MRR} + \text{Expansion} - \text{Contraction} - \text{Churn}}{\text{Starting MRR}}$. An NRR $> 100\%$ means existing customers grow revenue even without new signups!
- **Cohort Analysis**:
  - Groups users by **acquisition date** (e.g., Jan Signup Cohort vs Feb Signup Cohort) and tracks their retention over relative ages (`Month 0`, `Month 1`, `Month 2`).
  - **Why Cohorts Matter**: Overall active user growth can look healthy even while product quality is declining if marketing spends heavily to replace churning users.

| Metric | Formula | Healthy Signal |
| --- | --- | --- |
| D7 Retention | $\text{Active on Day 7} / \text{Cohort Size}$ | Curve flattens instead of hitting 0% |
| Logo Churn | $\text{Lost Customers} / \text{Starting Customers}$ | Decreasing across newer cohorts |
| DAU / MAU | $\text{DAU} / \text{MAU}$ | Higher = stronger daily habit |
| NRR | $(\text{Start} + \text{Exp} - \text{Churn}) / \text{Start}$ | $> 100\%$ in strong B2B SaaS |

## Examples

### 1. Computing Monthly Cohort Retention and Net Revenue Retention (NRR) in Python

```python
cohorts = {
    "2026-01": [1000, 420, 310, 280],  # Month 0, Month 1, Month 2, Month 3 active users
    "2026-02": [1200, 540, 420],       # Month 0, Month 1, Month 2
    "2026-03": [1500, 750],            # Month 0, Month 1
}

print("Cohort Retention Matrix (%):")
for month, counts in cohorts.items():
    base = counts[0]
    pcts = [f"{(c / base) * 100:5.1f}%" for c in counts]
    print(f"{month}: " + " | ".join(pcts))

# Net Revenue Retention (NRR) example
start_mrr, expansion_mrr, contraction_mrr, churned_mrr = 100000, 18000, 4000, 7000
nrr = (start_mrr + expansion_mrr - contraction_mrr - churned_mrr) / start_mrr
print(f"\nNet Revenue Retention (NRR): {nrr:.1%}")
```

Expected output:

```text
Cohort Retention Matrix (%):
2026-01: 100.0% |  42.0% |  31.0% |  28.0%
2026-02: 100.0% |  45.0% |  35.0%
2026-03: 100.0% |  50.0%

Net Revenue Retention (NRR): 107.0%
```

## Common mistakes

- **Defining "active user" as any app open or notification receipt**: Always anchor retention to a **core value action** (e.g., *completed a lesson*, *sent a message*, *placed an order*), not passive background pings.
- **Confusing Logo Churn with Revenue Churn**: Losing 10 tiny free-tier/\$10 accounts hurts logo churn less than losing 1 enterprise \$50,000 account; track both.
- **Comparing blended monthly churn without cohorts**: New-user churn is much higher than 12-month-tenured user churn; mixing them hides onboarding regressions.
- **Expecting D1/D7 retention for low-frequency products**: A tax-filing app or real-estate portal should measure annual or 90-day retention, not D1.

## Interview questions

1. **Why is Cohort Analysis better than looking at aggregate Monthly Active Users (MAU)?**
   Aggregate MAU can keep rising due to heavy marketing spend even when new users are churning faster than before; cohort tables isolate retention by signup period so you can see whether product stickiness is genuinely improving.
2. **What does it mean when a retention curve flattens out vs slopes steadily toward 0%?**
   A curve that **flattens** (e.g., around 25%) indicates strong **product-market fit** for a core retained segment, whereas a curve heading to 0% means the product fails to build lasting value.
3. **How can Net Revenue Retention (NRR) exceed 100% even if some customers churn?**
   When **expansion revenue** (upsells, extra seats, usage tiers) from retained customers is larger than the revenue lost to downgrades and churn.
4. **What is the difference between N-Day Retention and Rolling (Unbounded) Retention?**
   N-Day Retention checks whether a user returned specifically on Day $N$, while Rolling Retention counts users who returned on Day $N$ *or any subsequent day*.
5. **What does a DAU/MAU ratio of 0.20 vs 0.60 tell you about user behavior?**
   `0.20` means the average monthly user engages ~6 days per month (weekly/occasional habit), while `0.60` means ~18 days per month (strong daily habit).
6. **How would you define "churn" for a non-subscription e-commerce marketplace?**
   Define an **inactivity window** based on the natural purchase cycle (e.g., if 90% of repeat buyers reorder within 60 days, a customer with no order in 90 days is classified as churned).

## References

- [Wikipedia: Cohort analysis](https://en.wikipedia.org/wiki/Cohort_analysis)
- [Wikipedia: Churn rate](https://en.wikipedia.org/wiki/Churn_rate)
