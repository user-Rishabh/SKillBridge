#!/usr/bin/env python3
"""
Verification suite for /content/aptitude/numerical.json.
Checks schema, uniqueness, option distribution, independent second-method checks
for 6 topics, prints 8 random questions for manual spot-checking, and prints a summary.
"""

from collections import Counter
from fractions import Fraction
import json
import math
from pathlib import Path
import random
import re

ROOT_DIR = Path(__file__).resolve().parent.parent
BANK_PATH = ROOT_DIR / "content" / "aptitude" / "numerical.json"


def check_basic_rules(questions):
    assert len(questions) >= 60, f"Expected >= 60 questions, got {len(questions)}"

    ids = set()
    q_texts = set()
    idx_counts = Counter()

    for q in questions:
        qid = q.get("id")
        assert qid and qid not in ids, f"Duplicate or missing id: {qid}"
        ids.add(qid)

        qtext = (q.get("question") or "").strip()
        assert qtext and qtext not in q_texts, f"Duplicate or empty question text: {qid}"
        q_texts.add(qtext)

        opts = q.get("options")
        assert isinstance(opts, list) and len(opts) == 4, f"Expected 4 options in {qid}"
        assert len(set(opts)) == 4, f"Duplicate options in {qid}: {opts}"
        for o in opts:
            low = o.lower()
            assert "none of these" not in low and "all of the above" not in low, f"Disallowed option in {qid}: {o}"

        c_idx = q.get("correct_index")
        assert isinstance(c_idx, int) and 0 <= c_idx <= 3, f"Invalid correct_index in {qid}: {c_idx}"
        idx_counts[c_idx] += 1

        exp = (q.get("explanation") or "").strip()
        assert len(exp) > 10, f"Empty/short explanation in {qid}"

    for pos in range(4):
        assert idx_counts[pos] >= 10, f"Answer position {pos} underrepresented: {dict(idx_counts)}"

    return idx_counts


def parse_int(s: str) -> int:
    return int(s.replace("₹", "").replace(",", "").strip())


def run_independent_checks(questions):
    checked = 0

    for q in questions:
        qid = q["id"]
        ans = q["options"][q["correct_index"]]
        text = q["question"]

        # 1. Simple Interest: verify I = sum of yearly simple interests
        if qid.startswith("num-si-") and "Find the simple interest on" in text:
            m = re.search(r"₹([\d,]+) at (\d+)% per annum for (\d+) years", text)
            if m:
                p, r, t = parse_int(m.group(1)), int(m.group(2)), int(m.group(3))
                yearly = Fraction(p * r, 100)
                total = sum(yearly for _ in range(t))
                assert parse_int(ans) == total, f"SI mismatch in {qid}"
                checked += 1

        # 2. Compound Interest: verify via iterative year-by-year compounding
        elif qid.startswith("num-ci-") and "compounded annually?" in text:
            m = re.search(r"₹([\d,]+) at (\d+)% per annum for 2 years", text)
            if m:
                p, r = parse_int(m.group(1)), int(m.group(2))
                bal = Fraction(p)
                for _ in range(2):
                    bal += bal * Fraction(r, 100)
                assert parse_int(ans) == bal - p, f"CI mismatch in {qid}"
                checked += 1

        # 3. Time & Work: verify via brute-force daily accumulation
        elif qid.startswith("num-time-work-") and "working together?" in text:
            m = re.search(r"in (\d+) days and B can finish the same job in (\d+) days", text)
            if m:
                a, b = int(m.group(1)), int(m.group(2))
                expected_days = int(ans.split()[0])
                work = Fraction(0)
                for _ in range(expected_days):
                    work += Fraction(1, a) + Fraction(1, b)
                assert work == Fraction(1), f"Time & Work mismatch in {qid}: {work}"
                checked += 1

        # 4. HCF & LCM: verify divisibility and product property
        elif qid.startswith("num-hcf-lcm-") and "What is the LCM of" in text:
            m = re.search(r"LCM of (\d+) and (\d+)", text)
            if m:
                a, b = int(m.group(1)), int(m.group(2))
                lcm_val = int(ans)
                assert lcm_val % a == 0 and lcm_val % b == 0, f"LCM divisibility failed in {qid}"
                assert lcm_val * math.gcd(a, b) == a * b, f"LCM*HCF != a*b in {qid}"
                checked += 1

        # 5. Probability: verify via brute-force enumeration for two-dice questions
        elif qid.startswith("num-probability-") and "Two fair six-sided dice" in text:
            m = re.search(r"sum of at least (\d+)", text)
            if m:
                target = int(m.group(1))
                fav = sum(1 for d1 in range(1, 7) for d2 in range(1, 7) if d1 + d2 >= target)
                expected = Fraction(fav, 36)
                expected_str = str(expected.numerator) if expected.denominator == 1 else f"{expected.numerator}/{expected.denominator}"
                assert ans == expected_str, f"Probability mismatch in {qid}: {ans} vs {expected_str}"
                checked += 1

        # 6. Averages: verify list average directly
        elif qid.startswith("num-averages-") and "Find the average of the numbers:" in text:
            nums_str = text.split(":")[1].rstrip(".")
            nums = [int(x.strip()) for x in nums_str.split(",")]
            assert Fraction(sum(nums), len(nums)) == int(ans), f"Average mismatch in {qid}"
            checked += 1

    assert checked >= 10, f"Expected >= 10 independent checks across >= 5 topics, ran {checked}"
    return checked


def main():
    questions = json.loads(BANK_PATH.read_text(encoding="utf-8"))
    idx_counts = check_basic_rules(questions)
    checked = run_independent_checks(questions)

    topic_counts = Counter(q["topic"] for q in questions)
    diff_counts = Counter(q["difficulty"] for q in questions)

    print("=== VERIFICATION PASSED ===")
    print(f"Total questions: {len(questions)}")
    print(f"Independent second-method assertions passed: {checked}")
    print(f"Answer index distribution (0..3): {dict(sorted(idx_counts.items()))}")

    print("\n--- Questions per Topic ---")
    for topic, count in sorted(topic_counts.items()):
        print(f"  {topic}: {count}")

    print("\n--- Questions per Difficulty ---")
    for diff, count in sorted(diff_counts.items()):
        pct = round((count / len(questions)) * 100, 1)
        print(f"  {diff}: {count} ({pct}%)")

    rng = random.Random(42)
    sample = rng.sample(questions, 8)
    print("\n=== 8 RANDOMLY CHOSEN QUESTIONS FOR MANUAL CHECK ===")
    for idx, q in enumerate(sample, 1):
        print(f"\n[{idx}] ({q['id']} · {q['topic']} · {q['difficulty']})")
        print(q["question"])
        for opt_i, opt in enumerate(q["options"]):
            marker = "  *" if opt_i == q["correct_index"] else "   "
            print(f"{marker} {chr(65 + opt_i)}. {opt}")
        print(f"Answer: {chr(65 + q['correct_index'])}. {q['options'][q['correct_index']]}")
        print(f"Explanation: {q['explanation']}")


if __name__ == "__main__":
    main()
