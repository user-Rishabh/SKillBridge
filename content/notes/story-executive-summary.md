---
topic_id: story-executive-summary
skill: Storytelling & Presentation
title: Structuring an Executive Summary
reference_links:
  - https://en.wikipedia.org/wiki/Pyramid_principle
  - https://hbr.org/2014/11/how-to-present-to-senior-executives
---

## Overview

Senior leaders often have 5 minutes—or just 2 minutes at the start of a meeting—to decide whether to fund a project or change strategy. If you bury your conclusion on Slide 14 after walking through every SQL query you ran, you lose the room. Using the **Minto Pyramid Principle** and **SCQA** lets you deliver crisp, executive-ready summaries every time.

## Key concepts

- **Bottom-Line Up Front (BLUF) / Minto Pyramid Principle**:
  - **Top of Pyramid**: Lead immediately with your **main recommendation / answer**.
  - **Middle Layer**: 2–3 supporting arguments (key findings), each backed by a clear metric.
  - **Bottom / Appendix**: Detailed methodology, SQL queries, edge cases, and sensitivity checks.
- **SCQA Framework (for Context in 30 Seconds)**:
  - **S (Situation)**: Established baseline everyone agrees on (*"Q3 revenue grew 12% YoY"*).
  - **C (Complication)**: The problem or tension (*"However, D30 retention on Android dropped from 28% to 19%"*).
  - **Q (Question)**: What we set out to answer (*"What caused the drop, and how do we recover it?"*).
  - **A (Answer)**: Your headline recommendation (*"Roll back checkout v4.2 and add UPI retry—recovering ₹12L/month"*).
- **The 3-Slide / 2-Minute Structure**:
  1. **Slide 1 — Executive Summary**: Headline takeaway + 3 bulleted supporting facts + recommended action.
  2. **Slide 2 — Key Evidence**: 1–2 focused charts proving the root cause and segment breakdown.
  3. **Slide 3 — Action Plan & Impact**: Quantified ROI, owner, timeline, and next steps.

| Audience Style | Wrong Order (Academic) | Right Order (Executive / BLUF) |
| --- | --- | --- |
| Opening | "First I cleaned 50,000 rows in Pandas..." | "We can recover ₹12L/mo by fixing Android UPI." |
| Middle | "Then I ran 6 different joins..." | "Here are the 2 charts proving 96% of loss is Android." |
| Closing | "So in conclusion, maybe check UPI." | "Next step: ship hotfix Friday, monitor D7 CVR." |

## Examples

### 1. Generating a structured BLUF Executive Summary in Python

```python
def format_exec_summary(headline, evidence, next_step):
    lines = [f"HEADLINE: {headline}", "", "KEY EVIDENCE:"]
    for idx, item in enumerate(evidence, 1):
        lines.append(f"  {idx}. {item}")
    lines.extend(["", f"RECOMMENDED NEXT STEP: {next_step}"])
    return "\n".join(lines)

summary = format_exec_summary(
    headline="Fix Android v4.2 UPI timeout to recover ~INR 7.2L/month in lost orders.",
    evidence=[
        "Overall orders fell 15% WoW, with 96.7% of the drop isolated to Android.",
        "iOS (-1.0%) and Web (-0.3%) conversion rates remained stable.",
        "Payment gateway logs show a 4.1x spike in UPI timeout errors since Tuesday's deploy.",
    ],
    next_step="Eng to hotfix UPI SDK by Thursday; Analytics to verify CVR recovery over 7 days."
)
print(summary)
```

Expected output:

```text
HEADLINE: Fix Android v4.2 UPI timeout to recover ~INR 7.2L/month in lost orders.

KEY EVIDENCE:
  1. Overall orders fell 15% WoW, with 96.7% of the drop isolated to Android.
  2. iOS (-1.0%) and Web (-0.3%) conversion rates remained stable.
  3. Payment gateway logs show a 4.1x spike in UPI timeout errors since Tuesday's deploy.

RECOMMENDED NEXT STEP: Eng to hotfix UPI SDK by Thursday; Analytics to verify CVR recovery over 7 days.
```

## Common mistakes

- **Building a "mystery novel" presentation**: Waiting until the final slide to reveal the answer frustrates executives who may get pulled out of the meeting 5 minutes in.
- **Leading with data-cleaning war stories**: Stakeholders care about the *decision*, not how hard it was to parse date strings; move technical methodology to an **Appendix** slide.
- **Presenting 8–10 ungrouped bullet points**: Human working memory holds ~3–4 points cleanly; group findings into **3 clear pillars**.
- **Ending without an explicit ask or owner**: Every executive summary should close with *who* does *what* by *when*.

## Interview questions

1. **What is the Minto Pyramid Principle (BLUF) in analytics presentations?**
   Start with the **conclusion/recommendation first** (top of the pyramid), then support it with 2–3 structured key findings, and keep granular data/methodology in the appendix.
2. **How do you use the SCQA framework to open an executive presentation?**
   State the agreed **Situation**, introduce the **Complication** (problem/opportunity), frame the **Question**, and immediately deliver the **Answer** (your recommendation).
3. **Where should you put SQL queries, data-cleaning steps, and statistical test details in a stakeholder deck?**
   In the **Appendix**—available if someone asks to inspect methodology, without cluttering the main 3–5 decision slides.
4. **How do you structure a 2-minute summary of a 2-week analysis for a busy VP?**
   Spend 20 seconds on the headline recommendation + estimated impact, 60 seconds on the 2–3 strongest supporting metrics, and 40 seconds on concrete next steps, risks, and owners.
5. **Why is "3 supporting points" a good rule of thumb for executive summaries?**
   Grouping findings into three distinct, non-overlapping pillars makes the argument easy to remember and verify without overwhelming listeners.
6. **What should you do if an executive interrupts Slide 1 to ask a deep technical question?**
   Answer concisely in one sentence, offer to show the exact breakdown in the **Appendix** right away or after finishing the core recommendation, and keep the meeting anchored on the decision.

## References

- [Wikipedia: Pyramid principle](https://en.wikipedia.org/wiki/Pyramid_principle)
- [Harvard Business Review: How to Present to Senior Executives](https://hbr.org/2014/11/how-to-present-to-senior-executives)
