---
topic_id: story-so-what-insights
skill: Storytelling & Presentation
title: Turning Charts into Actionable Insights
reference_links:
  - https://www.storytellingwithdata.com/books
  - https://hbr.org/2016/06/visualizations-that-really-work
---

## Overview

Stakeholders do not hire analysts to read numbers aloud off a slide—they hire analysts to answer **"So what, and what should we do next?"** Turning raw observations (*"Cart abandonment is 68%"*) into quantified, actionable recommendations (*"Fixing the mobile UPI timeout could recover ₹12L/month in GMV"*) is what separates standout candidates in case interviews.

## Key concepts

- **Observation vs Insight vs Recommendation**:
  - **Observation (What)**: A literal reading of the chart (*"Mobile conversion fell from 4.2% to 2.9% in November"*).
  - **Insight (Why)**: Explains the underlying driver (*"Android checkout errors spiked 4x after the v4.2 payment SDK update"*).
  - **Recommendation (Now What)**: Specific action + owner + **quantified impact** (*"Roll back v4.2 payment SDK to recover ~1,300 monthly orders (~₹12L GMV)"*).
- **The "So What?" Test**:
  - Before putting any chart on a slide, write one sentence starting with *"Because of this data, the team should..."*. If you cannot finish that sentence, the chart is trivia, not an insight.
- **Quantifying Impact & Trade-Offs**:
  - Always estimate **expected upside**, **effort/cost**, and **risk/guardrails** so decision-makers can prioritize between competing ideas.
- **Tailoring to Your Audience**:
  - **Executives**: Care about revenue, margin, risk, and timeline.
  - **Product Managers**: Care about user friction, funnel steps, and A/B test hypotheses.
  - **Engineers**: Care about latency, error logs, and specific endpoints/OS versions.

| Level | Example Statement | Decision Value |
| --- | --- | --- |
| Observation | "D7 retention is 18%." | Low (just a number) |
| Insight | "Users who invite 1 teammate on Day 1 retain at 44% vs 12% for solo users." | Medium (identifies lever) |
| Actionable Rec | "Prompt teammate invite during onboarding to lift overall D7 retention by ~6 pts." | High (drives roadmap) |

## Examples

### 1. Ranking actionable opportunities by quantified revenue impact in Python

```python
opportunities = [
    {"initiative": "Fix Android UPI timeout", "affected_users": 4000, "cvr_lift": 0.15, "aov": 1200, "effort_weeks": 1},
    {"initiative": "Redesign footer links",   "affected_users": 8000, "cvr_lift": 0.005, "aov": 1200, "effort_weeks": 2},
    {"initiative": "Add guest checkout",      "affected_users": 2500, "cvr_lift": 0.10, "aov": 1500, "effort_weeks": 3},
]

ranked = []
for op in opportunities:
    monthly_rev_impact = op["affected_users"] * op["cvr_lift"] * op["aov"]
    roi_per_week = monthly_rev_impact / op["effort_weeks"]
    ranked.append((roi_per_week, monthly_rev_impact, op["initiative"]))

for roi, rev, name in sorted(ranked, reverse=True):
    print(f"{name:<25} | Est. Impact: INR {rev:,.0f}/mo | Impact/Week: INR {roi:,.0f}")
```

Expected output:

```text
Fix Android UPI timeout   | Est. Impact: INR 720,000/mo | Impact/Week: INR 720,000
Add guest checkout        | Est. Impact: INR 375,000/mo | Impact/Week: INR 125,000
Redesign footer links     | Est. Impact: INR 48,000/mo | Impact/Week: INR 24,000
```

## Common mistakes

- **Narrating the axes instead of the takeaway**: Saying *"The blue bar is Q1 and the orange bar is Q2, and Q2 is higher"* wastes your audience's attention.
- **Recommending vague actions**: *"We should improve marketing"* or *"Make the UI better"* is not actionable; specify *which* channel, *which* screen, and *what* measurable change.
- **Skipping impact sizing**: Without a rough back-of-the-envelope estimate (e.g., `4,000 users × 15% lift × ₹1,200 AOV`), stakeholders cannot tell a ₹7.2L fix apart from a ₹48K tweak.
- **Hiding uncertainty or caveats**: Always mention key assumptions or sample limitations briefly so your recommendation stays credible.

## Interview questions

1. **What is the difference between an observation and an actionable insight?**
   An observation describes *what* happened in the data (e.g., "churn rose 4%"), while an actionable insight explains *why* it happened and pairs it with a specific, quantified next step for the business.
2. **How do you prioritize between three different insights you found in an analysis?**
   Estimate the **business impact** (revenue saved, hours reduced, conversion lift) divided by **implementation effort/risk**—leading with high-impact, low-effort wins.
3. **If an analysis finds no statistically significant difference in an A/B test, what is your recommendation?**
   Recommend **not shipping** the variant as-is, share whether the test was underpowered or hit a guardrail, and propose either iterating on a bolder hypothesis or cleaning up unused experiment code.
4. **How do you tailor the same data insight for a VP of Product vs an Engineering Lead?**
   For the VP, lead with **user impact, revenue upside, and roadmap priority**; for the Engineering Lead, highlight **exact error codes, affected OS/API versions, and latency percentiles**.
5. **What makes a recommendation "specific and testable"?**
   It names the **target segment**, the **exact intervention**, the **success metric (OEC)**, and a **target timeframe or A/B test plan** to validate the expected lift.
6. **Why should you include a rough back-of-the-envelope impact estimate with every recommendation?**
   Even an approximate sizing (`users × expected lift × value`) anchors stakeholders on order of magnitude (`₹50K` vs `₹50L`) and justifies engineering investment.

## References

- [Storytelling with Data: Books & Resources](https://www.storytellingwithdata.com/books)
- [Harvard Business Review: Visualizations That Really Work](https://hbr.org/2016/06/visualizations-that-really-work)
