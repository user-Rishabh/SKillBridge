#!/usr/bin/env python3
"""
Deterministic generator for SkillBridge TCS NQT Foundation Numerical Ability bank.
Uses Python standard library only (exact integers & Fractions, fixed RNG seed).
Preserves the 10 original seed questions (num-1..num-10) and appends 65 generated questions.
"""

from fractions import Fraction
import json
import math
from pathlib import Path
import random

SEED = 20261129
ROOT_DIR = Path(__file__).resolve().parent.parent
BANK_PATH = ROOT_DIR / "content" / "aptitude" / "numerical.json"

SEED_IDS = {f"num-{i}" for i in range(1, 11)}


def fmt_rupees(val: int) -> str:
    return f"₹{val:,}"


def fmt_frac(f: Fraction) -> str:
    if f.denominator == 1:
        return str(f.numerator)
    return f"{f.numerator}/{f.denominator}"


def make_options(rng: random.Random, correct_val: str, distractors: list[str], target_idx: int):
    unique_wrong = []
    seen = {correct_val}
    for d in distractors:
        if d not in seen:
            seen.add(d)
            unique_wrong.append(d)
    if len(unique_wrong) < 3:
        raise ValueError(f"Not enough distinct distractors for {correct_val}: {distractors}")
    chosen_wrong = unique_wrong[:3]
    rng.shuffle(chosen_wrong)
    options = chosen_wrong[:target_idx] + [correct_val] + chosen_wrong[target_idx:]
    return options, target_idx


# ── Topic Generators (5 each: 2 easy, 2 medium, 1 hard) ────────

def gen_percentages(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                base = rng.choice([400, 500, 600, 800, 1200, 1500, 2000, 2500])
                pct = rng.choice([12, 15, 18, 20, 25, 30])
                inc = rng.choice([True, False])
                if inc:
                    ans = base + (base * pct) // 100
                    q_text = f"A monthly bus pass costs {fmt_rupees(base)}. If the fare increases by {pct}%, what is the new pass price?"
                    exp = f"{pct}% of {fmt_rupees(base)} = {fmt_rupees((base * pct)//100)}. New price = {fmt_rupees(base)} + {fmt_rupees((base * pct)//100)} = {fmt_rupees(ans)}."
                    wrong = [
                        fmt_rupees(base - (base * pct) // 100),
                        fmt_rupees(base + pct),
                        fmt_rupees(base + (base * (pct + 5)) // 100),
                    ]
                else:
                    ans = base - (base * pct) // 100
                    q_text = f"A jacket is marked at {fmt_rupees(base)}. During a sale it is reduced by {pct}%. What is the sale price?"
                    exp = f"Discount = {pct}% of {fmt_rupees(base)} = {fmt_rupees((base * pct)//100)}. Sale price = {fmt_rupees(base)} − {fmt_rupees((base * pct)//100)} = {fmt_rupees(ans)}."
                    wrong = [
                        fmt_rupees(base + (base * pct) // 100),
                        fmt_rupees((base * pct) // 100),
                        fmt_rupees(base - (base * (pct - 5)) // 100),
                    ]
            elif diff == "medium":
                # Salary / price successive percentage change
                p1 = rng.choice([10, 20, 25, 30])
                p2 = rng.choice([10, 20, 25])
                init = rng.choice([1000, 2000, 4000, 5000, 8000])
                after1 = init * (100 + p1) // 100
                if (after1 * (100 - p2)) % 100 != 0:
                    continue
                final_v = after1 * (100 - p2) // 100
                q_text = f"An item's price of {fmt_rupees(init)} is first raised by {p1}% and then lowered by {p2}%. What is the final price?"
                exp = f"After {p1}% rise: {fmt_rupees(init)} × {100+p1}/100 = {fmt_rupees(after1)}. After {p2}% drop: {fmt_rupees(after1)} × {100-p2}/100 = {fmt_rupees(final_v)}."
                wrong = [
                    fmt_rupees(init * (100 + p1 - p2) // 100),
                    fmt_rupees(init + p1 * 10 - p2 * 10),
                    fmt_rupees(after1 + (after1 * p2) // 100),
                ]
                ans = final_v
            else:
                # Reverse percentage: after A% increase, value is V; find original
                pct = rng.choice([12, 15, 20, 25])
                orig = rng.choice([1200, 1600, 2000, 2400, 3200, 4000])
                new_val = orig * (100 + pct) // 100
                q_text = f"After a {pct}% hike, an employee's monthly allowance became {fmt_rupees(new_val)}. What was the allowance before the hike?"
                exp = f"Original × (100 + {pct})/100 = {fmt_rupees(new_val)}. So original = {fmt_rupees(new_val)} × 100 / {100+pct} = {fmt_rupees(orig)}."
                wrong = [
                    fmt_rupees(new_val - (new_val * pct) // 100),
                    fmt_rupees(new_val - pct * 10),
                    fmt_rupees(orig + 100),
                ]
                ans = orig

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, fmt_rupees(ans), wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-percentages-{i:03d}",
                "section": "numerical",
                "topic": "Percentages",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_ratio(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                a, b = rng.choice([(2, 3), (3, 5), (4, 7), (5, 8), (3, 4)])
                k = rng.randint(40, 120)
                total = (a + b) * k
                ans = a * k
                q_text = f"A sum of {fmt_rupees(total)} is divided between Ankit and Neha in the ratio {a}:{b}. How much does Ankit receive?"
                exp = f"Total parts = {a} + {b} = {a+b}. One part = {fmt_rupees(total)} / {a+b} = {fmt_rupees(k)}. Ankit's share = {a} × {fmt_rupees(k)} = {fmt_rupees(ans)}."
                wrong = [fmt_rupees(b * k), fmt_rupees(total // a), fmt_rupees(ans + k)]
            elif diff == "medium":
                a, b, c = rng.choice([(2, 3, 4), (3, 4, 5), (1, 2, 3), (2, 5, 3)])
                k = rng.randint(25, 80)
                total = (a + b + c) * k
                ans = (c - a) * k
                if ans <= 0:
                    continue
                q_text = f"Three partners share {fmt_rupees(total)} in the ratio {a}:{b}:{c}. How much more does the third partner get than the first?"
                exp = f"Total parts = {a+b+c}. Each part = {fmt_rupees(k)}. Difference = ({c} − {a}) × {fmt_rupees(k)} = {fmt_rupees(ans)}."
                wrong = [fmt_rupees(c * k), fmt_rupees((b - a) * k + 10), fmt_rupees((c + a) * k)]
            else:
                # Present age ratio & future age ratio
                a, b = rng.choice([(3, 4), (4, 5), (5, 7)])
                k = rng.choice([4, 5, 6, 8])
                x0, y0 = a * k, b * k
                years = rng.choice([4, 6, 8])
                g = math.gcd(x0 + years, y0 + years)
                na, nb = (x0 + years) // g, (y0 + years) // g
                if na == a and nb == b:
                    continue
                ans = x0
                q_text = f"The present ages of Kabir and Tina are in the ratio {a}:{b}. After {years} years, their ages will be in the ratio {na}:{nb}. What is Kabir's present age?"
                exp = f"Let present ages be {a}k and {b}k. Then ({a}k + {years})/({b}k + {years}) = {na}/{nb}, which solves to k = {k}. Kabir's age = {a} × {k} = {ans} years."
                wrong = [f"{y0} years", f"{x0 + years} years", f"{x0 - 2} years"]
                ans_str = f"{ans} years"
                if q_text in used_q:
                    continue
                try:
                    opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
                except ValueError:
                    continue
                used_q.add(q_text)
                out.append({
                    "id": f"num-ratio-{i:03d}",
                    "section": "numerical",
                    "topic": "Ratio and Proportion",
                    "difficulty": diff,
                    "question": q_text,
                    "options": opts,
                    "correct_index": c_idx,
                    "explanation": exp,
                    "verified_by": "code",
                })
                break

            ans_str = fmt_rupees(ans)
            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-ratio-{i:03d}",
                "section": "numerical",
                "topic": "Ratio and Proportion",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_profit_loss(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                cp = rng.choice([400, 600, 800, 1000, 1500, 2000])
                p = rng.choice([10, 12, 15, 20, 25])
                sp = cp * (100 + p) // 100
                q_text = f"A trader buys a keyboard for {fmt_rupees(cp)} and sells it at a {p}% profit. What is the selling price?"
                exp = f"Profit = {p}% of {fmt_rupees(cp)} = {fmt_rupees(sp - cp)}. Selling price = {fmt_rupees(cp)} + {fmt_rupees(sp - cp)} = {fmt_rupees(sp)}."
                wrong = [fmt_rupees(cp - (sp - cp)), fmt_rupees(cp + p), fmt_rupees(sp + 50)]
                ans_str = fmt_rupees(sp)
            elif diff == "medium":
                cp = rng.choice([800, 1000, 1200, 1600, 2000])
                loss_p = rng.choice([10, 15, 20])
                gain_p = rng.choice([10, 15, 25])
                sp1 = cp * (100 - loss_p) // 100
                sp2 = cp * (100 + gain_p) // 100
                q_text = f"By selling a chair for {fmt_rupees(sp1)}, a dealer incurs a {loss_p}% loss. At what price must he sell it to make a {gain_p}% profit?"
                exp = f"Cost price = {fmt_rupees(sp1)} × 100 / {100-loss_p} = {fmt_rupees(cp)}. Target selling price = {fmt_rupees(cp)} × {100+gain_p}/100 = {fmt_rupees(sp2)}."
                wrong = [fmt_rupees(sp1 * (100 + gain_p) // 100), fmt_rupees(cp), fmt_rupees(sp2 - 100)]
                ans_str = fmt_rupees(sp2)
            else:
                # Marked price with discount yielding profit
                cp = rng.choice([1000, 1200, 1600, 2000])
                markup = rng.choice([25, 40, 50])
                disc = rng.choice([10, 20])
                mp = cp * (100 + markup) // 100
                if (mp * (100 - disc)) % 100 != 0:
                    continue
                sp = mp * (100 - disc) // 100
                net_pct = Fraction(sp - cp, cp) * 100
                if net_pct.denominator != 1:
                    continue
                ans = net_pct.numerator
                q_text = f"A shopkeeper marks an item {markup}% above its cost price of {fmt_rupees(cp)} and allows a {disc}% discount on the marked price. What is his net profit percentage?"
                exp = f"Marked price = {fmt_rupees(mp)}. Selling price after {disc}% discount = {fmt_rupees(sp)}. Profit = {fmt_rupees(sp - cp)} on {fmt_rupees(cp)}, which is {ans}%."
                wrong = [f"{markup - disc}%", f"{markup - disc + 5}%", f"{ans + 4}%"]
                ans_str = f"{ans}%"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-profit-loss-{i:03d}",
                "section": "numerical",
                "topic": "Profit and Loss",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_simple_interest(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                p = rng.choice([3000, 4000, 5000, 6000, 8000, 12000])
                r = rng.choice([5, 6, 8, 9, 10])
                t = rng.choice([2, 3, 4])
                si = (p * r * t) // 100
                q_text = f"Find the simple interest on {fmt_rupees(p)} at {r}% per annum for {t} years."
                exp = f"SI = (P × R × T) / 100 = ({p} × {r} × {t}) / 100 = {fmt_rupees(si)}."
                wrong = [fmt_rupees(p + si), fmt_rupees((p * r) // 100), fmt_rupees(si + r * 10)]
                ans_str = fmt_rupees(si)
            elif diff == "medium":
                p = rng.choice([4000, 5000, 7500, 8000, 10000])
                r = rng.choice([6, 8, 10, 12])
                t = rng.choice([2, 3, 4, 5])
                si = (p * r * t) // 100
                amt = p + si
                q_text = f"A sum invested at {r}% per annum simple interest amounts to {fmt_rupees(amt)} in {t} years. What was the principal invested?"
                exp = f"Amount = P × (1 + {r}×{t}/100) = P × {100 + r*t}/100 = {fmt_rupees(amt)}. Thus P = {fmt_rupees(p)}."
                wrong = [fmt_rupees(amt - (amt * r * t) // 100), fmt_rupees(si), fmt_rupees(p + 500)]
                ans_str = fmt_rupees(p)
            else:
                # Find rate when SI for two periods or doubling is given
                t = rng.choice([5, 8, 10])
                r = Fraction(100, t)
                if r.denominator != 1:
                    continue
                ans = r.numerator
                q_text = f"At what annual rate of simple interest will a sum of money double itself in {t} years?"
                exp = f"To double, SI = P. Using P = (P × R × {t}) / 100 gives R = 100 / {t} = {ans}%."
                wrong = [f"{ans * 2}%", f"{ans + 5}%", f"{max(2, ans - 3)}%"]
                ans_str = f"{ans}%"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-si-{i:03d}",
                "section": "numerical",
                "topic": "Simple Interest",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_compound_interest(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            p = rng.choice([5000, 8000, 10000, 12000, 15000, 20000])
            r = rng.choice([5, 8, 10, 12, 15])
            amt_frac = Fraction(p) * Fraction(100 + r, 100) ** 2
            if amt_frac.denominator != 1:
                continue
            amt = amt_frac.numerator
            ci = amt - p
            si = (p * r * 2) // 100

            if diff == "easy":
                q_text = f"What is the compound interest on {fmt_rupees(p)} at {r}% per annum for 2 years, compounded annually?"
                exp = f"Year 1 interest = {fmt_rupees((p*r)//100)}. Year 2 interest = {r}% of {fmt_rupees(p + (p*r)//100)} = {fmt_rupees(ci - (p*r)//100)}. Total CI = {fmt_rupees(ci)}."
                wrong = [fmt_rupees(si), fmt_rupees(amt), fmt_rupees(ci + 100)]
                ans_str = fmt_rupees(ci)
            elif diff == "medium":
                q_text = f"A sum of {fmt_rupees(p)} is invested at {r}% per annum compound interest, compounded annually. What is the total amount after 2 years?"
                exp = f"Amount = {p} × (1 + {r}/100)² = {p} × {(100+r)**2}/10000 = {fmt_rupees(amt)}."
                wrong = [fmt_rupees(p + si), fmt_rupees(ci), fmt_rupees(amt - 150)]
                ans_str = fmt_rupees(amt)
            else:
                diff_ci_si = ci - si
                q_text = f"The difference between compound interest (compounded annually) and simple interest on a certain sum at {r}% per annum for 2 years is {fmt_rupees(diff_ci_si)}. Find the sum."
                exp = f"For 2 years, CI − SI = P × (r/100)². So {diff_ci_si} = P × ({r}/100)², giving P = {fmt_rupees(p)}."
                wrong = [fmt_rupees(p // 2), fmt_rupees(p + 2000), fmt_rupees(diff_ci_si * 100 // r)]
                ans_str = fmt_rupees(p)

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-ci-{i:03d}",
                "section": "numerical",
                "topic": "Compound Interest",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_time_work(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            a = rng.choice([6, 8, 10, 12, 15, 20, 24, 30])
            b = rng.choice([8, 10, 12, 15, 20, 24, 30, 40])
            if a == b:
                continue
            rate_sum = Fraction(1, a) + Fraction(1, b)
            together = Fraction(1, 1) / rate_sum

            if diff == "easy":
                if together.denominator != 1:
                    continue
                ans = together.numerator
                q_text = f"A can finish a job in {a} days and B can finish the same job in {b} days. In how many days can they finish it working together?"
                exp = f"Combined 1-day work = 1/{a} + 1/{b} = {fmt_frac(rate_sum)}. Days needed = {ans} days."
                wrong = [f"{a + b} days", f"{(a + b) // 2} days", f"{ans + 2} days"]
                ans_str = f"{ans} days"
            elif diff == "medium":
                k = rng.randint(2, min(a, b) - 2)
                done = rate_sum * k
                if done >= 1:
                    continue
                rem = 1 - done
                rem_days = rem / Fraction(1, b)
                if rem_days.denominator != 1:
                    continue
                ans = rem_days.numerator
                q_text = f"P can complete a project in {a} days and Q in {b} days. They work together for {k} days, after which P leaves. How many more days will Q take to finish the remaining work?"
                exp = f"In {k} days together they complete {k} × (1/{a} + 1/{b}) = {fmt_frac(done)}. Remaining = {fmt_frac(rem)}. Q finishes at 1/{b} per day in {ans} days."
                wrong = [f"{ans + 2} days", f"{max(1, ans - 2)} days", f"{b - k} days"]
                ans_str = f"{ans} days"
            else:
                # Two pipes fill, one empties
                c = rng.choice([12, 15, 20, 24, 30])
                net_rate = Fraction(1, a) + Fraction(1, b) - Fraction(1, c)
                if net_rate <= 0:
                    continue
                fill_time = Fraction(1, 1) / net_rate
                if fill_time.denominator != 1:
                    continue
                ans = fill_time.numerator
                q_text = f"Pipe X fills a tank in {a} hours, Pipe Y fills it in {b} hours, and an outlet Pipe Z empties it in {c} hours. If all three are opened together, in how many hours will the tank be full?"
                exp = f"Net 1-hour fill = 1/{a} + 1/{b} − 1/{c} = {fmt_frac(net_rate)}. Time to fill = {ans} hours."
                wrong = [f"{ans + 4} hours", f"{max(1, ans - 3)} hours", f"{a + b - c} hours"]
                ans_str = f"{ans} hours"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-time-work-{i:03d}",
                "section": "numerical",
                "topic": "Time and Work",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_tsd(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                speed = rng.choice([36, 45, 54, 60, 72, 90])
                hrs = rng.choice([3, 4, 5, 6])
                dist = speed * hrs
                q_text = f"A car travels at a uniform speed of {speed} km/h for {hrs} hours. What total distance does it cover?"
                exp = f"Distance = Speed × Time = {speed} × {hrs} = {dist} km."
                wrong = [f"{dist + speed} km", f"{dist - 20} km", f"{speed + hrs} km"]
                ans_str = f"{dist} km"
            elif diff == "medium":
                # Train crossing pole or platform (m/s -> km/h)
                mps = rng.choice([10, 15, 20, 25, 30])
                kmh = mps * 18 // 5
                t = rng.choice([12, 15, 18, 20, 24])
                total_m = mps * t
                train_len = rng.choice([120, 150, 180, 200])
                plat_len = total_m - train_len
                if plat_len < 60:
                    continue
                q_text = f"A train {train_len} m long runs at {kmh} km/h. How long will it take to cross a {plat_len} m long bridge?"
                exp = f"Speed = {kmh} × 5/18 = {mps} m/s. Total distance = {train_len} + {plat_len} = {total_m} m. Time = {total_m} / {mps} = {t} seconds."
                wrong = [f"{train_len // mps} seconds", f"{t + 5} seconds", f"{max(2, t - 4)} seconds"]
                ans_str = f"{t} seconds"
            else:
                # Average speed for equal distances
                v1, v2 = rng.choice([(30, 60), (40, 60), (20, 30), (24, 40), (30, 45)])
                avg = Fraction(2 * v1 * v2, v1 + v2)
                if avg.denominator != 1:
                    continue
                ans = avg.numerator
                q_text = f"A cyclist rides from town A to town B at {v1} km/h and returns along the same route at {v2} km/h. What is his average speed for the entire round trip?"
                exp = f"For equal distances, average speed = 2×{v1}×{v2} / ({v1}+{v2}) = {2*v1*v2} / {v1+v2} = {ans} km/h."
                wrong = [f"{(v1 + v2) // 2} km/h", f"{ans + 4} km/h", f"{max(10, ans - 4)} km/h"]
                ans_str = f"{ans} km/h"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-tsd-{i:03d}",
                "section": "numerical",
                "topic": "Time, Speed and Distance",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_averages(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                n = rng.choice([5, 6, 7, 9])
                avg = rng.randint(18, 45)
                nums = [avg + d for d in range(-(n // 2), n // 2 + 1)]
                if len(nums) != n:
                    continue
                q_text = f"Find the average of the numbers: {', '.join(map(str, nums))}."
                exp = f"Sum = {sum(nums)}. Average = {sum(nums)} / {n} = {avg}."
                wrong = [str(avg + 2), str(avg - 2), str(avg + 5)]
                ans_str = str(avg)
            elif diff == "medium":
                n = rng.choice([6, 8, 10, 12])
                avg1 = rng.randint(20, 40)
                inc = rng.choice([2, 3, 4])
                new_avg = avg1 + inc
                added = (n + 1) * new_avg - n * avg1
                q_text = f"The average score of {n} students is {avg1}. When a new student joins, the average increases by {inc}. What is the new student's score?"
                exp = f"Old total = {n} × {avg1} = {n*avg1}. New total = {n+1} × {new_avg} = {(n+1)*new_avg}. New student's score = {(n+1)*new_avg} − {n*avg1} = {added}."
                wrong = [str(avg1 + inc), str(added - inc), str(added + 5)]
                ans_str = str(added)
            else:
                # Replacement in a group
                n = rng.choice([8, 10, 12])
                old_w = rng.randint(45, 60)
                inc = rng.choice([2, 3])
                new_w = old_w + n * inc
                q_text = f"The average weight of {n} parcels increases by {inc} kg when a parcel weighing {old_w} kg is replaced by a new parcel. What is the weight of the new parcel?"
                exp = f"Total weight increases by {n} × {inc} = {n*inc} kg. New parcel weight = {old_w} + {n*inc} = {new_w} kg."
                wrong = [f"{old_w + inc} kg", f"{new_w - inc} kg", f"{new_w + 4} kg"]
                ans_str = f"{new_w} kg"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-averages-{i:03d}",
                "section": "numerical",
                "topic": "Averages",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_hcf_lcm(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                g = rng.choice([6, 8, 12, 15, 18])
                p, q = rng.choice([(2, 3), (3, 4), (3, 5), (4, 5), (5, 7)])
                a, b = g * p, g * q
                lcm = (a * b) // g
                q_text = f"What is the LCM of {a} and {b}?"
                exp = f"HCF({a}, {b}) = {g}. LCM = ({a} × {b}) / {g} = {lcm}."
                wrong = [str(g), str(lcm // 2), str(lcm + g)]
                ans_str = str(lcm)
            elif diff == "medium":
                g = rng.choice([8, 9, 12, 14, 16])
                p, q = rng.choice([(3, 5), (4, 7), (5, 6), (2, 7)])
                a, b = g * p, g * q
                lcm = (a * b) // g
                q_text = f"The HCF of two numbers is {g} and their LCM is {lcm}. If one number is {a}, find the other number."
                exp = f"Other number = (HCF × LCM) / {a} = ({g} × {lcm}) / {a} = {b}."
                wrong = [str(b + g), str(max(1, b - g)), str(lcm // q)]
                ans_str = str(b)
            else:
                # Traffic lights / bells ringing together
                x, y, z = rng.choice([(12, 15, 20), (10, 15, 25), (15, 20, 30), (18, 24, 36)])
                lcm_xy = (x * y) // math.gcd(x, y)
                lcm_xyz = (lcm_xy * z) // math.gcd(lcm_xy, z)
                q_text = f"Three bells toll at intervals of {x}, {y}, and {z} seconds respectively. If they toll together at 9:00:00 AM, after how many seconds will they next toll together?"
                exp = f"They next toll together after LCM({x}, {y}, {z}) = {lcm_xyz} seconds."
                wrong = [f"{lcm_xyz // 2} seconds", f"{x + y + z} seconds", f"{lcm_xyz * 2} seconds"]
                ans_str = f"{lcm_xyz} seconds"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-hcf-lcm-{i:03d}",
                "section": "numerical",
                "topic": "HCF and LCM",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_mixtures(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                a, b = rng.choice([(3, 2), (4, 1), (5, 3), (7, 3)])
                k = rng.randint(4, 10)
                total = (a + b) * k
                milk = a * k
                q_text = f"A {total}-litre solution contains milk and water in the ratio {a}:{b}. How many litres of milk are in the solution?"
                exp = f"Total parts = {a+b}. Milk = ({a}/{a+b}) × {total} = {milk} litres."
                wrong = [f"{b * k} litres", f"{milk + k} litres", f"{max(1, milk - k)} litres"]
                ans_str = f"{milk} litres"
            elif diff == "medium":
                # Alligation: two varieties of rice/tea mixed
                p1 = rng.choice([40, 50, 60])
                p2 = rng.choice([80, 90, 100])
                mean_p = rng.choice([65, 70, 75])
                if not (p1 < mean_p < p2):
                    continue
                q1 = p2 - mean_p
                q2 = mean_p - p1
                g = math.gcd(q1, q2)
                r1, r2 = q1 // g, q2 // g
                q_text = f"In what ratio should rice costing {fmt_rupees(p1)}/kg be mixed with rice costing {fmt_rupees(p2)}/kg to get a mixture worth {fmt_rupees(mean_p)}/kg?"
                exp = f"By alligation: ({p2} − {mean_p}) : ({mean_p} − {p1}) = {q1}:{q2} = {r1}:{r2}."
                wrong = [f"{r2}:{r1}", f"{r1+1}:{r2}", f"{r1}:{r2+1}"]
                ans_str = f"{r1}:{r2}"
            else:
                # Adding water to change ratio
                a, b = rng.choice([(5, 2), (4, 1), (7, 2)])
                b2 = b + rng.choice([2, 3])
                k = rng.choice([5, 6, 8, 10])
                total = (a + b) * k
                milk = a * k
                water = b * k
                # milk / (water + w) = a / b2 => water + w = b2 * k => w = (b2 - b) * k
                w = (b2 - b) * k
                q_text = f"A {total}-litre mixture of milk and water has ratio {a}:{b}. How many litres of water must be added to make the ratio {a}:{b2}?"
                exp = f"Milk = {milk} L, Water = {water} L. To get {a}:{b2}, water must become {b2}×{k} = {b2*k} L, so add {b2*k} − {water} = {w} litres."
                wrong = [f"{w + 5} litres", f"{max(2, w - 4)} litres", f"{b2 * k} litres"]
                ans_str = f"{w} litres"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-mixtures-{i:03d}",
                "section": "numerical",
                "topic": "Mixtures and Alligation",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_probability(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                red = rng.randint(3, 7)
                blue = rng.randint(4, 8)
                green = rng.randint(2, 5)
                total = red + blue + green
                prob = Fraction(red, total)
                q_text = f"A bag contains {red} red, {blue} blue, and {green} green balls. One ball is drawn at random. What is the probability that it is red?"
                exp = f"Total balls = {red}+{blue}+{green} = {total}. P(red) = {red}/{total} = {fmt_frac(prob)}."
                wrong = [
                    fmt_frac(Fraction(blue, total)),
                    fmt_frac(Fraction(green, total)),
                    fmt_frac(Fraction(red, red + blue)),
                ]
                ans_str = fmt_frac(prob)
            elif diff == "medium":
                # Standard 52-card deck
                kind = rng.choice(["king or queen", "red face card", "spade", "heart or diamond"])
                if kind == "king or queen":
                    fav = 8
                elif kind == "red face card":
                    fav = 6
                elif kind == "spade":
                    fav = 13
                else:
                    fav = 26
                prob = Fraction(fav, 52)
                q_text = f"One card is drawn at random from a standard 52-card deck. What is the probability of drawing a {kind}?"
                exp = f"There are {fav} favourable cards out of 52. Probability = {fav}/52 = {fmt_frac(prob)}."
                wrong = [
                    fmt_frac(Fraction(fav + 2, 52)),
                    fmt_frac(Fraction(max(1, fav - 2), 52)),
                    fmt_frac(Fraction(fav, 26)) if fav < 26 else "1/4",
                ]
                ans_str = fmt_frac(prob)
            else:
                # Two dice sum condition
                target = rng.choice([7, 8, 10])
                fav = sum(1 for d1 in range(1, 7) for d2 in range(1, 7) if d1 + d2 >= target)
                prob = Fraction(fav, 36)
                q_text = f"Two fair six-sided dice are rolled simultaneously. What is the probability of getting a sum of at least {target}?"
                exp = f"Out of 36 outcomes, {fav} pairs have sum ≥ {target}. Probability = {fav}/36 = {fmt_frac(prob)}."
                wrong = [
                    fmt_frac(Fraction(fav - 1, 36)),
                    fmt_frac(Fraction(fav + 2, 36)),
                    fmt_frac(Fraction(36 - fav, 36)),
                ]
                ans_str = fmt_frac(prob)

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-probability-{i:03d}",
                "section": "numerical",
                "topic": "Probability",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_mensuration(rng: random.Random, idx_cycle):
    diffs = ["easy", "easy", "medium", "medium", "hard"]
    out = []
    used_q = set()
    for i, diff in enumerate(diffs, 1):
        while True:
            if diff == "easy":
                l = rng.randint(12, 26)
                b = rng.randint(8, l - 2)
                area = l * b
                q_text = f"Find the area of a rectangle whose length is {l} cm and breadth is {b} cm."
                exp = f"Area = length × breadth = {l} × {b} = {area} sq. cm."
                wrong = [f"{2 * (l + b)} sq. cm", f"{l + b} sq. cm", f"{area + l} sq. cm"]
                ans_str = f"{area} sq. cm"
            elif diff == "medium":
                # Cuboid volume or triangle area
                if i % 2 == 0:
                    l, b, h = rng.randint(6, 12), rng.randint(4, 9), rng.randint(3, 8)
                    vol = l * b * h
                    q_text = f"A rectangular water tank is {l} m long, {b} m wide, and {h} m deep. What is its volume in cubic metres?"
                    exp = f"Volume = {l} × {b} × {h} = {vol} cubic m."
                    wrong = [f"{2*(l*b + b*h + h*l)} cubic m", f"{vol + l*b} cubic m", f"{l*b + h} cubic m"]
                    ans_str = f"{vol} cubic m"
                else:
                    base = rng.choice([12, 14, 16, 18, 22])
                    ht = rng.choice([8, 10, 12, 14])
                    area = (base * ht) // 2
                    q_text = f"What is the area of a triangle with base {base} cm and height {ht} cm?"
                    exp = f"Area = (1/2) × base × height = (1/2) × {base} × {ht} = {area} sq. cm."
                    wrong = [f"{base * ht} sq. cm", f"{area + base} sq. cm", f"{base + ht} sq. cm"]
                    ans_str = f"{area} sq. cm"
            else:
                # Cylinder volume using pi = 22/7
                r = rng.choice([7, 14])
                h = rng.choice([10, 12, 15, 20])
                vol = (22 * r * r * h) // 7
                q_text = f"Find the volume of a right circular cylinder of radius {r} cm and height {h} cm (take π = 22/7)."
                exp = f"Volume = πr²h = (22/7) × {r} × {r} × {h} = {vol} cubic cm."
                wrong = [
                    f"{(2 * 22 * r * h) // 7} cubic cm",
                    f"{vol // 2} cubic cm",
                    f"{vol + 154} cubic cm",
                ]
                ans_str = f"{vol} cubic cm"

            if q_text in used_q:
                continue
            try:
                opts, c_idx = make_options(rng, ans_str, wrong, next(idx_cycle))
            except ValueError:
                continue
            used_q.add(q_text)
            out.append({
                "id": f"num-mensuration-{i:03d}",
                "section": "numerical",
                "topic": "Mensuration",
                "difficulty": diff,
                "question": q_text,
                "options": opts,
                "correct_index": c_idx,
                "explanation": exp,
                "verified_by": "code",
            })
            break
    return out


def gen_di(rng: random.Random, idx_cycle):
    # Two 4-row plain-text tables: 3 questions on Table 1, 2 questions on Table 2 (total 5)
    t1_rows = [
        ("North", 240, 280, 320),
        ("South", 200, 250, 300),
        ("East",  160, 200, 240),
        ("West",  180, 220, 260),
    ]
    t1_str = (
        "Units sold (in hundreds) by 4 regions across Q1, Q2, and Q3:\n"
        "Region | Q1  | Q2  | Q3\n"
        "-------+-----+-----+----\n"
        + "\n".join(f"{r:<6} | {q1:<3} | {q2:<3} | {q3}" for r, q1, q2, q3 in t1_rows)
    )

    # Q1 (easy): Total Q1 sales across all 4 regions
    q1_sum = sum(r[1] for r in t1_rows)
    opts1, c1 = make_options(rng, str(q1_sum), [str(q1_sum + 40), str(q1_sum - 60), str(q1_sum + 80)], next(idx_cycle))

    # Q2 (medium): Percentage increase in South from Q1 to Q3
    s_q1, s_q3 = t1_rows[1][1], t1_rows[1][3]
    pct_inc = ((s_q3 - s_q1) * 100) // s_q1
    opts2, c2 = make_options(rng, f"{pct_inc}%", [f"{pct_inc - 10}%", f"{pct_inc + 15}%", "33%"], next(idx_cycle))

    # Q3 (medium): Ratio of East total to North total
    east_tot = sum(t1_rows[2][1:])
    north_tot = sum(t1_rows[0][1:])
    g = math.gcd(east_tot, north_tot)
    opts3, c3 = make_options(rng, f"{east_tot//g}:{north_tot//g}", [f"{north_tot//g}:{east_tot//g}", "3:4", "2:3"], next(idx_cycle))

    t2_rows = [
        ("2022", 420, 340),
        ("2023", 500, 380),
        ("2024", 560, 440),
        ("2025", 640, 480),
    ]
    t2_str = (
        "Annual Revenue and Expenses (in ₹ lakhs) of a company:\n"
        "Year | Revenue | Expenses\n"
        "-----+---------+---------\n"
        + "\n".join(f"{y} | {rev:<7} | {exp}" for y, rev, exp in t2_rows)
    )

    # Q4 (easy): Average annual profit (Revenue - Expenses) over the 4 years
    profits = [rev - exp for _, rev, exp in t2_rows]
    avg_profit = sum(profits) // 4
    opts4, c4 = make_options(rng, f"₹{avg_profit} lakhs", [f"₹{avg_profit + 20} lakhs", f"₹{avg_profit - 15} lakhs", f"₹{sum(profits)} lakhs"], next(idx_cycle))

    # Q5 (hard): Percentage profit margin (Profit / Expenses * 100) in 2025
    p_2025 = t2_rows[3][1] - t2_rows[3][2]
    exp_2025 = t2_rows[3][2]
    margin = Fraction(p_2025 * 100, exp_2025)
    opts5, c5 = make_options(rng, f"{fmt_frac(margin)}%", ["25%", "30%", "40%"], next(idx_cycle))

    return [
        {
            "id": "num-di-001",
            "section": "numerical",
            "topic": "Data Interpretation",
            "difficulty": "easy",
            "question": f"{t1_str}\n\nWhat is the total Q1 sales (in hundreds) across all four regions?",
            "options": opts1,
            "correct_index": c1,
            "explanation": f"Total Q1 sales = 240 + 200 + 160 + 180 = {q1_sum}.",
            "verified_by": "code",
        },
        {
            "id": "num-di-002",
            "section": "numerical",
            "topic": "Data Interpretation",
            "difficulty": "medium",
            "question": f"{t1_str}\n\nWhat is the percentage increase in South region sales from Q1 to Q3?",
            "options": opts2,
            "correct_index": c2,
            "explanation": f"Increase = 300 − 200 = 100 on base 200, which is (100/200) × 100 = {pct_inc}%.",
            "verified_by": "code",
        },
        {
            "id": "num-di-003",
            "section": "numerical",
            "topic": "Data Interpretation",
            "difficulty": "medium",
            "question": f"{t1_str}\n\nWhat is the ratio of total sales in the East region to total sales in the North region?",
            "options": opts3,
            "correct_index": c3,
            "explanation": f"East total = 160+200+240 = {east_tot}. North total = 240+280+320 = {north_tot}. Ratio = {east_tot}:{north_tot} = {east_tot//g}:{north_tot//g}.",
            "verified_by": "code",
        },
        {
            "id": "num-di-004",
            "section": "numerical",
            "topic": "Data Interpretation",
            "difficulty": "easy",
            "question": f"{t2_str}\n\nWhat is the average annual profit (Revenue − Expenses) across the 4 years?",
            "options": opts4,
            "correct_index": c4,
            "explanation": f"Profits are 80, 120, 120, and 160 lakhs. Total = 480 lakhs; average = 480 / 4 = ₹{avg_profit} lakhs.",
            "verified_by": "code",
        },
        {
            "id": "num-di-005",
            "section": "numerical",
            "topic": "Data Interpretation",
            "difficulty": "hard",
            "question": f"{t2_str}\n\nIn 2025, what was the profit percentage relative to expenses?",
            "options": opts5,
            "correct_index": c5,
            "explanation": f"In 2025, Profit = 640 − 480 = 160 lakhs on Expenses = 480 lakhs. Profit % = (160/480) × 100 = {fmt_frac(margin)}%.",
            "verified_by": "code",
        },
    ]


def balanced_index_cycle(rng: random.Random):
    while True:
        block = [0, 1, 2, 3]
        rng.shuffle(block)
        for x in block:
            yield x


def main():
    rng = random.Random(SEED)
    idx_cycle = balanced_index_cycle(rng)

    existing = json.loads(BANK_PATH.read_text(encoding="utf-8"))
    seeds = [q for q in existing if q.get("id") in SEED_IDS]
    if len(seeds) != 10:
        raise RuntimeError(f"Expected 10 seed questions, found {len(seeds)}")

    generated = []
    for gen_fn in (
        gen_percentages,
        gen_ratio,
        gen_profit_loss,
        gen_simple_interest,
        gen_compound_interest,
        gen_time_work,
        gen_tsd,
        gen_averages,
        gen_hcf_lcm,
        gen_mixtures,
        gen_probability,
        gen_mensuration,
        gen_di,
    ):
        generated.extend(gen_fn(rng, idx_cycle))

    combined = seeds + generated
    BANK_PATH.write_text(json.dumps(combined, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Generated {len(generated)} new questions. Total in {BANK_PATH}: {len(combined)}")


if __name__ == "__main__":
    main()
