---
topic_id: story-case-walkthrough
skill: Storytelling & Presentation
title: Walking Through Portfolio Case Studies
reference_links:
  - https://en.wikipedia.org/wiki/Situation,_task,_action,_result
  - https://www.indeed.com/career-advice/interviewing/how-to-explain-a-project-in-an-interview
---

## Overview

In both HR and hiring-manager rounds, you will almost certainly hear: *"Walk me through one of your SQL, Excel, or dashboard projects."* Candidates often lose points by listing tools (`"I used Pandas and Power BI"`) instead of explaining the **business problem**, **analytical trade-offs**, and **measurable outcome**. A crisp 2-minute walkthrough turns your portfolio into proof you can deliver on the job.

## Key concepts

- **The 4-Part Project Walkthrough Structure (Adapted STAR / Problem-to-Impact)**:
  1. **Business Problem (20 sec)**: Who was the stakeholder, what decision was stuck, and what KPI mattered? (*"An e-commerce dataset had 32% repeat-purchase drop-off; the goal was to identify high-churn segments."*)
  2. **Data & Approach (30 sec)**: Data size, cleaning challenges, and *why* you chose your method (e.g., cohort SQL queries + Star Schema Power BI model).
  3. **Key Findings (30 sec)**: Share **1–2 concrete numbers** you uncovered (*"First-time buyers using COD returned at 11% vs 34% for prepaid"*).
  4. **Impact / Recommendation (20 sec)**: What action your analysis drove (or would drive in production) and what you'd improve next.
- **Showing Ownership & Trade-Offs**:
  - Mention **one tricky edge case** you solved (e.g., fixing duplicate `order_id`s from a many-to-many join, or switching from `mean` to `median` due to outliers). That proves you actually built the project yourself!
- **Preparing for Follow-Up Drills**:
  - Expect interviewers to ask: *"What if your dataset was 100x larger?"*, *"Why did you pick this chart?"*, or *"What assumption could break your conclusion?"*.

| Walkthrough Step | Weak Answer | Strong Interview Answer |
| --- | --- | --- |
| Problem | "I downloaded a Kaggle CSV." | "Analyzed 50K orders to diagnose why repeat orders fell 18%." |
| Method | "I wrote SQL and made charts." | "Built a Star Schema in Power BI using `D30` cohort SQL CTEs." |
| Finding | "I found interesting trends." | "COD users churned 3x faster than prepaid in Tier-2 cities." |
| Outcome | "The dashboard looked nice." | "Recommended prepaid cashback nudges, targeting +6% retention." |

## Examples

### 1. Structuring a 90-second portfolio project pitch in Python

```python
project_pitch = {
    "problem": "Diagnose why 65% of trial users churned before day 14 in a SaaS dataset (40K users).",
    "approach": "Cleaned duplicate events in SQL, built D1-D30 cohort tables, and modeled KPIs in Power BI.",
    "edge_case": "Caught a many-to-many join on user_subscriptions that initially inflated MRR by 22%.",
    "finding": "Users completing >= 3 core workflows in Week 1 retained at 58% vs 14% otherwise.",
    "action": "Proposed an interactive Day-1 checklist; estimated +8 pts D14 retention uplift.",
}

for section, text in project_pitch.items():
    print(f"[{section.upper()}] {text}")
```

Expected output:

```text
[PROBLEM] Diagnose why 65% of trial users churned before day 14 in a SaaS dataset (40K users).
[APPROACH] Cleaned duplicate events in SQL, built D1-D30 cohort tables, and modeled KPIs in Power BI.
[EDGE_CASE] Caught a many-to-many join on user_subscriptions that initially inflated MRR by 22%.
[FINDING] Users completing >= 3 core workflows in Week 1 retained at 58% vs 14% otherwise.
[ACTION] Proposed an interactive Day-1 checklist; estimated +8 pts D14 retention uplift.
```

## Common mistakes

- **Reciting a laundry list of libraries**: Spending 60 seconds listing `NumPy, Pandas, Matplotlib, Seaborn, Power BI` without explaining *what business question* they answered.
- **Zero numbers in the walkthrough**: Saying *"I found which products sold best"* instead of *"Top 10% of SKUs drove 64% of gross margin"* makes the project sound superficial.
- **Not knowing limitations of your own dataset**: Pretending a public Kaggle dataset has no biases or missing fields signals lack of critical thinking; proactively note caveats (e.g., *"No marketing spend column, so I couldn't compute Paid CAC"*).
- **Going over 3 minutes without pausing**: Keep the core pitch to **90–120 seconds**, then invite the interviewer to dive deeper into SQL, modeling, or business recommendations.

## Interview questions

1. **How long should your initial project walkthrough be in an interview?**
   **90 to 120 seconds**—long enough to cover the problem, approach, key finding, and impact clearly, while leaving room for the interviewer to ask targeted follow-up questions.
2. **Why is mentioning a specific data bug or modeling trade-off so effective during a walkthrough?**
   It demonstrates genuine hands-on ownership (not just following a tutorial) and shows you actively validate data quality before trusting charts.
3. **How do you frame "impact" if your portfolio project used a public/static dataset rather than a live company database?**
   State the **concrete business recommendation** your findings support and quantify the **estimated upside** based on the dataset's baseline volume and conversion numbers.
4. **What should you say when an interviewer asks "What would you do differently next time?"**
   Mention a real improvement—such as adding automated data quality tests, normalizing into a Star Schema earlier, or validating the hypothesis with a controlled A/B test.
5. **How do you explain a technical project to an HR recruiter vs a Hiring Manager?**
   With **HR**, focus on the business goal, collaboration, and measurable outcome in plain language; with a **Hiring Manager**, keep the same structure while highlighting SQL/DAX/Python design choices and edge cases.
6. **What is the best way to handle a question about a tool or metric you didn't include in the project?**
   Acknowledge the gap honestly, explain what data would be needed to compute it, and describe briefly how you would add it.

## References

- [Wikipedia: Situation, task, action, result (STAR)](https://en.wikipedia.org/wiki/Situation,_task,_action,_result)
- [Indeed Career Guide: How to Explain a Project in an Interview](https://www.indeed.com/career-advice/interviewing/how-to-explain-a-project-in-an-interview)
