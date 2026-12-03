---
topic_id: kpi-funnel-conversion
skill: Business Metrics & KPIs
title: Funnel & Conversion Metrics
reference_links:
  - https://en.wikipedia.org/wiki/Conversion_funnel
  - https://amplitude.com/blog/funnel-analysis
---

## Overview

Whether you are analyzing an e-commerce checkout, a SaaS onboarding flow, or a job portal application, **funnel analysis** measures how users progress through a sequence of steps—and where they drop off. In product and business analyst case interviews, breaking a conversion rate into **step-by-step micro-conversions** is the fastest way to pinpoint where product fixes will drive the biggest revenue lift.

## Key concepts

- **Funnel Steps & Drop-Off**:
  - Example e-commerce funnel: `Visit -> Product View -> Add to Cart -> Checkout Started -> Purchase Completed`.
  - **Step-to-Step Conversion Rate**: $\frac{\text{Users at Step } k}{\text{Users at Step } k-1} \times 100$.
  - **Overall Conversion Rate**: $\frac{\text{Users at Final Step}}{\text{Users at Step } 1} \times 100$.
- **Unique Users vs Total Events**:
  - Always measure funnels by **unique users** (within a conversion window, e.g., 7 days), not raw event counts—otherwise one user clicking "Add to Cart" five times inflates the step above 100%.
- **Open vs Closed Funnels**:
  - **Closed (Strict) Funnel**: Users must complete Step 1 before Step 2 counts (e.g., `Signup -> Onboarding -> Purchase`).
  - **Open Funnel**: Users can enter at Step 2 directly (e.g., landing on a product page from Google Search without visiting the homepage).
- **Segmentation**:
  - Aggregate funnel conversion hides broken experiences; always slice by **platform (`iOS / Android / Web`)**, **traffic source (`Organic / Paid`)**, and **new vs returning users**.

| Metric | Formula | What It Tells You |
| --- | --- | --- |
| Step Conversion | $\text{Users}_k / \text{Users}_{k-1}$ | Friction at a specific screen |
| Drop-Off Rate | $1 - \text{Step Conversion}$ | % of users lost at that step |
| Overall Funnel CVR | $\text{Purchases} / \text{Visitors}$ | End-to-end efficiency |
| Time-to-Convert | $\text{Median}(t_{\text{final}} - t_{\text{start}})$ | Speed of user progression |

## Examples

### 1. Computing step-by-step funnel conversion and identifying the biggest bottleneck in Python

```python
funnel_counts = [
    ("Visit", 10000),
    ("Product View", 6000),
    ("Add to Cart", 2400),
    ("Checkout", 1200),
    ("Purchase", 480),
]

print(f"{'Stage':<15} {'Users':>7} {'Step CVR':>10} {'Overall CVR':>12} {'Drop-off':>10}")
start_users = funnel_counts[0][1]
prev_users = start_users
biggest_drop = ("", 0.0)

for idx, (stage, users) in enumerate(funnel_counts):
    step_cvr = 100.0 if idx == 0 else (users / prev_users) * 100
    overall_cvr = (users / start_users) * 100
    drop_pct = 0.0 if idx == 0 else 100.0 - step_cvr
    if drop_pct > biggest_drop[1]:
        biggest_drop = (f"{funnel_counts[idx-1][0]} -> {stage}", drop_pct)
    print(f"{stage:<15} {users:>7} {step_cvr:>9.1f}% {overall_cvr:>11.2f}% {drop_pct:>9.1f}%")
    prev_users = users

print("\nLargest relative drop-off:", biggest_drop[0], f"({biggest_drop[1]:.1f}%)")
```

Expected output:

```text
Stage             Users   Step CVR  Overall CVR   Drop-off
Visit             10000     100.0%       100.00%       0.0%
Product View       6000      60.0%        60.00%      40.0%
Add to Cart        2400      40.0%        24.00%      60.0%
Checkout           1200      50.0%        12.00%      50.0%
Purchase            480      40.0%         4.80%      60.0%

Largest relative drop-off: Product View -> Add to Cart (60.0%)
```

## Common mistakes

- **Counting total events instead of unique users**: Allows repeated clicks to push step conversion rates above 100%.
- **Ignoring the conversion time window**: Without a window (e.g., 24 hours or 7 days), users who signed up in January and purchased in November distort short-term campaign evaluations.
- **Optimizing top-of-funnel traffic when checkout is broken**: Doubling ad spend into a leaky 40% checkout drop-off wastes budget; fix bottom-of-funnel friction first for higher ROI.
- **Evaluating overall conversion without segmenting by device**: Mobile checkout bugs often get masked by healthy desktop conversion rates.

## Interview questions

1. **Why should funnel conversion be calculated on unique users rather than total event counts?**
   Because one user can trigger an intermediate event (like `Add to Cart` or `Retry Payment`) multiple times; using unique users keeps step rates bounded between 0% and 100% and reflects actual user progression.
2. **What is the difference between an Open Funnel and a Closed Funnel?**
   In a Closed Funnel, users must enter at Step 1 and follow every step in order; in an Open Funnel, users can enter at any step (useful when SEO or deep links drop users straight onto a product page).
3. **If `Product View -> Add to Cart` and `Checkout -> Purchase` both drop by 60%, which one should you investigate first?**
   Usually `Checkout -> Purchase` first, because users at Checkout already have high purchase intent—fixing payment failures, unexpected shipping fees, or slow OTP screens yields immediate revenue gains.
4. **Why is a conversion time window (e.g., 7 days) necessary in funnel analysis?**
   It ensures fair cohort comparisons (recent users have the same opportunity to convert as older users) and attributes conversions accurately to the product flow.
5. **How would you diagnose a sudden drop in overall conversion rate from 4.8% to 3.2%?**
   Break the funnel into step-by-step conversion rates and segment by device/OS, browser, traffic channel, and geography to isolate the exact step and segment that degraded.
6. **What is Time-to-Convert, and why pair it with conversion rate?**
   It measures how long users take to move from Step 1 to the goal; a UX redesign might keep final CVR flat while cutting Time-to-Convert in half, signaling reduced friction.

## References

- [Wikipedia: Conversion funnel](https://en.wikipedia.org/wiki/Conversion_funnel)
- [Amplitude: Guide to Funnel Analysis](https://amplitude.com/blog/funnel-analysis)
