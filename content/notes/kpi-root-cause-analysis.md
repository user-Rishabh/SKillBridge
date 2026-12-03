---
topic_id: kpi-root-cause-analysis
skill: Business Metrics & KPIs
title: Root Cause Analysis (Metric Drops)
reference_links:
  - https://en.wikipedia.org/wiki/Root_cause_analysis
  - https://www.mindtools.com/a38800v/5-whys
---

## Overview

One of the most common questions in product and data analyst interviews is: *"Daily orders dropped 15% yesterday—how do you investigate?"* Interviewers are not looking for a lucky guess; they want a **structured, MECE (Mutually Exclusive, Collectively Exhaustive)** diagnostic framework that rules out data bugs first, isolates the exact segment, and separates **internal** from **external** causes.

## Key concepts

- **5-Step Root Cause Analysis (RCA) Framework**:
  1. **Clarify & Verify Data Integrity**: Is the drop real or a **logging/ETL pipeline bug**? Check if upstream tables are delayed, a tracking SDK broke, or the metric definition changed.
  2. **Scope the Timeframe**: Was it a sudden cliff (release/outage) or a gradual decline (seasonality/competition)? Compare **WoW** (Week-over-Week) and **YoY** to rule out weekday/holiday patterns.
  3. **Decompose the Metric (Metric Tree)**:
     - $\text{Orders} = \text{Traffic} \times \text{Conversion Rate}$
     - $\text{Revenue} = \text{Orders} \times \text{Average Order Value (AOV)}$
     - Identify *which component* moved.
  4. **Segment & Slice**: Break the metric down by **Platform (`iOS / Android / Web`)**, **Geography**, **Channel (`Organic / Paid`)**, **New vs Returning**, and **Product Category** to see if the drop is localized or global.
  5. **Check Internal vs External Factors**:
     - **Internal**: App release, server latency/5xx errors, payment gateway outage, ended promo/discount, ad campaign paused.
     - **External**: Public holiday, competitor launch/sale, ISP outage, weather, macro shift.

| RCA Step | Key Question | Example Finding |
| --- | --- | --- |
| 1. Data Sanity | Did ETL or tracking fail? | Null `order_id`s or missing partition |
| 2. Time Pattern | Sudden cliff or gradual trend? | Dropped at 14:00 UTC right after deploy |
| 3. Metric Tree | Traffic drop or CVR drop? | Traffic flat, Checkout CVR fell 35% |
| 4. Segmentation | All users or one slice? | Isolated to Android v4.2 in India |
| 5. Internal/External | Deploy, promo, or holiday? | Broken UPI payment redirect in v4.2 |

## Examples

### 1. Decomposing a 15% order drop across segments in Python

```python
segments = [
    {"platform": "iOS",     "prev_orders": 4000, "curr_orders": 3960},
    {"platform": "Web",     "prev_orders": 3000, "curr_orders": 2990},
    {"platform": "Android", "prev_orders": 3000, "curr_orders": 1550},
]

total_prev = sum(s["prev_orders"] for s in segments)
total_curr = sum(s["curr_orders"] for s in segments)
print(f"Overall Orders: {total_prev} -> {total_curr} ({(total_curr - total_prev) / total_prev:.1%})")

for s in segments:
    delta = s["curr_orders"] - s["prev_orders"]
    pct = delta / s["prev_orders"]
    share_of_drop = delta / (total_curr - total_prev)
    print(f"  {s['platform']:<8}: {s['prev_orders']} -> {s['curr_orders']} ({pct:+.1%}) | {share_of_drop:.1%} of total drop")
```

Expected output:

```text
Overall Orders: 10000 -> 8500 (-15.0%)
  iOS     : 4000 -> 3960 (-1.0%) | 2.7% of total drop
  Web     : 3000 -> 2990 (-0.3%) | 0.7% of total drop
  Android : 3000 -> 1550 (-48.3%) | 96.7% of total drop
```

## Common mistakes

- **Jumping straight to product hypotheses before checking data quality**: Spending 20 minutes theorizing about user behavior when the real cause was an unparsed ETL job wastes time in real life and interviews.
- **Comparing Tuesday to Sunday without checking Week-over-Week (WoW)**: Weekend vs weekday seasonality easily creates 15–25% swings that are completely normal.
- **Looking only at the top-level aggregate**: As shown above, a `-15%` overall drop was actually a `-48.3%` crash on Android (`96.7%` of the drop) while iOS and Web were healthy.
- **Forgetting cannibalization or external events**: Sometimes orders on the main app drop because a new feature or flash sale shifted users elsewhere, or a major holiday/competitor event occurred.

## Interview questions

1. **What is the very first thing you check when an executive reports a sudden 20% drop in a dashboard metric?**
   **Data integrity and pipeline health**—verify that upstream ETL jobs completed, no duplicate/missing partitions occurred, and client event logging wasn't broken by a recent deploy.
2. **Why compare yesterday's metric against the same day last week (WoW) rather than just the day before?**
   Most consumer and B2B products have strong day-of-week seasonality (e.g., lower B2B usage on Sunday, higher food delivery on Friday); WoW controls for weekday effects.
3. **How do you use a Metric Tree to narrow down a drop in Daily Revenue?**
   Split $\text{Revenue} = \text{DAU} \times \text{Conversion Rate} \times \text{Average Order Value (AOV)}$, then check which branch changed to focus your investigation immediately.
4. **If Traffic is flat and Add-to-Cart is flat, but Purchases dropped 25%, where do you look?**
   Inspect the **checkout and payment funnel** (payment gateway error rates, OTP failures, shipping fee changes, or recent checkout UI releases) segmented by OS/app version and payment method.
5. **What does "MECE" mean in Root Cause Analysis, and why does it matter?**
   **Mutually Exclusive, Collectively Exhaustive**—structuring dimensions (e.g., `iOS + Android + Web`) so slices don't overlap and cover 100% of the metric, ensuring no root cause is missed.
6. **How do you distinguish an internal product issue from an external market shock?**
   An **internal** issue usually aligns with a deploy timestamp, server error spike, or specific app version/channel, whereas an **external** shock (holiday, competitor promo, regional ISP outage) affects all app versions and similar geographies simultaneously.

## References

- [Wikipedia: Root cause analysis](https://en.wikipedia.org/wiki/Root_cause_analysis)
- [MindTools: 5 Whys](https://www.mindtools.com/a38800v/5-whys)
