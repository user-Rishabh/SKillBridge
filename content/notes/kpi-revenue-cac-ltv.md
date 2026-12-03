---
topic_id: kpi-revenue-cac-ltv
skill: Business Metrics & KPIs
title: ARPU, CAC & Customer Lifetime Value
reference_links:
  - https://en.wikipedia.org/wiki/Customer_lifetime_value
  - https://en.wikipedia.org/wiki/Customer_acquisition_cost
---

## Overview

Product teams love engagement metrics, but executives fund businesses based on **unit economics**. Connecting usage to **ARPU** (Average Revenue Per User), **CAC** (Customer Acquisition Cost), **LTV** (Customer Lifetime Value), and **CAC Payback Period** is how analysts prove whether growth is profitable or burning cash.

## Key concepts

- **ARPU & ARPPU**:
  - **ARPU**: $\frac{\text{Total Revenue in Period}}{\text{Total Active Users}}$ — measures monetization across all users (including free tier).
  - **ARPPU**: $\frac{\text{Total Revenue}}{\text{Paying Users}}$ — isolates how much paying customers spend.
- **Customer Acquisition Cost (CAC)**:
  - $\text{CAC} = \frac{\text{Sales + Marketing Spend}}{\text{New Customers Acquired}}$ over the same period (factor in attribution lag if B2B sales cycles take 60+ days).
  - Distinguish **Blended CAC** (includes organic signups) from **Paid CAC** (only paid marketing spend / paid conversions).
- **Customer Lifetime Value (LTV)**:
  - Simple SaaS / subscription formula: $\text{LTV} = \frac{\text{ARPU} \times \text{Gross Margin \%}}{\text{Monthly Churn Rate}}$.
  - **Why Gross Margin Matters**: Using top-line revenue instead of **gross margin** overstates LTV by ignoring COGS (hosting, payment fees, support, shipping).
- **Unit Economics Benchmarks**:
  - **LTV : CAC Ratio**: Healthy target is **$\ge 3:1$**. Below `1:1` means you lose money on every customer; above `5:1` may mean you are under-investing in growth.
  - **CAC Payback Period**: $\frac{\text{CAC}}{\text{ARPU} \times \text{Gross Margin \%}}$ — months needed to recover acquisition cost (healthy SaaS target: **$< 12$ months**).

| Metric | Formula | Target Benchmark |
| --- | --- | --- |
| ARPU | $\text{Revenue} / \text{Active Users}$ | Rising via pricing/upsells |
| CAC | $\text{S\&M Spend} / \text{New Customers}$ | Track Paid CAC separately |
| LTV | $(\text{ARPU} \times \text{GM\%}) / \text{Churn}$ | Always include Gross Margin |
| LTV : CAC | $\text{LTV} / \text{CAC}$ | $\ge 3:1$ |
| Payback Period | $\text{CAC} / (\text{ARPU} \times \text{GM\%})$ | $< 12$ months |

## Examples

### 1. Calculating ARPU, LTV, LTV:CAC, and Payback Period in Python

```python
marketing_spend = 60000
new_customers = 400
monthly_arpu = 50.0
gross_margin = 0.80      # 80% gross margin
monthly_churn = 0.05     # 5% monthly churn (avg lifespan = 20 months)

cac = marketing_spend / new_customers
monthly_gross_profit = monthly_arpu * gross_margin
ltv = monthly_gross_profit / monthly_churn
ltv_cac_ratio = ltv / cac
payback_months = cac / monthly_gross_profit

print(f"CAC: ${cac:.2f}")
print(f"LTV (gross-margin adjusted): ${ltv:.2f}")
print(f"LTV:CAC Ratio: {ltv_cac_ratio:.2f}x")
print(f"CAC Payback Period: {payback_months:.2f} months")
```

Expected output:

```text
CAC: $150.00
LTV (gross-margin adjusted): $800.00
LTV:CAC Ratio: 5.33x
CAC Payback Period: 3.75 months
```

## Common mistakes

- **Omitting Gross Margin from LTV**: A marketplace with 20% gross margin and \$100 GMV per order only keeps \$20 in gross profit—using \$100 overstates LTV by 5x!
- **Mixing Blended CAC with Paid Marketing Decisions**: Organic word-of-mouth lowers Blended CAC, hiding the fact that marginal Paid Ads might have an unprofitable Paid CAC.
- **Dividing monthly ARPU by *annual* churn**: Units must match—monthly ARPU requires monthly churn; annual ARPU requires annual churn.
- **Treating `1 / Churn` as exact when churn is very high or non-constant**: Early-month churn is usually higher than long-term churn; cohort-based historical LTV is more accurate than the steady-state formula.

## Interview questions

1. **Why must Gross Margin be included in the LTV calculation?**
   Because top-line revenue must first pay for direct costs (COGS, server/shipping costs, payment processing); only gross profit is available to pay back CAC and generate company profit.
2. **What is a healthy `LTV : CAC` ratio, and what does `1.5:1` vs `8:1` signal?**
   `~3:1` or higher is healthy. `1.5:1` leaves too little margin after operating expenses, while `8:1` often signals under-spending on marketing and leaving growth on the table.
3. **Why do investors and CFOs care about CAC Payback Period in addition to LTV:CAC?**
   Even if LTV:CAC is `4:1`, a 36-month payback period ties up huge working capital and creates cash-flow risk if churn rises later; shorter payback (< 12 months) lets the company reinvest cash faster.
4. **What is the difference between Blended CAC and Paid CAC?**
   **Blended CAC** divides total acquisition spend by *all* new customers (organic + paid), whereas **Paid CAC** divides paid spend only by customers acquired through paid channels—which is essential for scaling ad budgets.
5. **How can a company improve its LTV:CAC ratio without cutting marketing spend?**
   Reduce churn (better onboarding/retention), increase ARPU (pricing tiers, upsells), improve gross margin, or boost landing-page conversion rates to lower CAC per signup.
6. **When does the simple `ARPU * GM% / Churn` formula break down?**
   When churn rates vary sharply by customer tenure or when a business is non-subscription (e.g., e-commerce), where cohort-based cumulative gross profit is more reliable.

## References

- [Wikipedia: Customer lifetime value](https://en.wikipedia.org/wiki/Customer_lifetime_value)
- [Wikipedia: Customer acquisition cost](https://en.wikipedia.org/wiki/Customer_acquisition_cost)
