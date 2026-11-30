#!/usr/bin/env python3
"""
Validator for SkillBridge /content/notes/*.md files.
Checks frontmatter, topic_id vs topics_config.js, required sections in order,
5-8 interview questions with answers, fenced code block language tags,
600-1300 word count, no placeholders (TODO/lorem/TBD), and executes runnable
Python (subprocess with timeout) and SQL (in-memory sqlite3) code blocks.
"""

import argparse
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import tempfile

ROOT_DIR = Path(__file__).resolve().parent.parent
NOTES_DIR = ROOT_DIR / "content" / "notes"
TOPICS_CFG_PATH = ROOT_DIR / "scripts" / "topics_config.js"

REQUIRED_SECTIONS = [
    "Overview",
    "Key concepts",
    "Examples",
    "Common mistakes",
    "Interview questions",
    "References",
]

PLACEHOLDER_RE = re.compile(r"\b(TODO|FIXME|lorem\s+ipsum|TBD|coming\s+soon)\b", re.IGNORECASE)


def load_valid_topic_ids() -> set[str]:
    text = TOPICS_CFG_PATH.read_text(encoding="utf-8")
    return set(re.findall(r"id:\s*['\"]([a-z0-9-]+)['\"]", text))


def parse_frontmatter(raw: str):
    text = raw.replace("\r\n", "\n")
    if not text.startswith("---\n"):
        return None, text
    end_idx = text.find("\n---\n", 4)
    if end_idx == -1:
        return None, text
    fm_block = text[4:end_idx]
    body = text[end_idx + 5 :]

    fm = {"topic_id": "", "skill": "", "title": "", "reference_links": []}
    in_refs = False
    for line in fm_block.split("\n"):
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith("- ") and in_refs:
            fm["reference_links"].append(stripped[2:].strip())
            continue
        in_refs = False
        if ":" in stripped:
            k, v = stripped.split(":", 1)
            k = k.strip()
            v = v.strip()
            if k == "reference_links":
                in_refs = True
            elif k in fm:
                fm[k] = v
    return fm, body


def extract_sections(body: str):
    headings = []
    for m in re.finditer(r"^##\s+(.+)$", body, re.MULTILINE):
        headings.append((m.group(1).strip(), m.start(), m.end()))
    return headings


def count_interview_questions(iq_text: str) -> tuple[int, list[str]]:
    errors = []
    # Match numbered items like "1. **Question?**"
    items = re.split(r"(?m)^(?=\d+\.\s+)", iq_text.strip())
    items = [it.strip() for it in items if re.match(r"^\d+\.\s+", it.strip())]
    for idx, it in enumerate(items, 1):
        lines = [ln.strip() for ln in it.split("\n") if ln.strip()]
        if len(lines) < 2:
            errors.append(f"Interview question {idx} is missing a short answer on the following line")
    return len(items), errors


def extract_code_blocks(body: str):
    """
    Returns list of dicts: {lang, code, norun, setup}.
    Supports <!-- norun --> or <!-- setup --> immediately above a fenced block.
    """
    lines = body.replace("\r\n", "\n").split("\n")
    blocks = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("```"):
            lang = line[3:].strip().lower()
            prev_line = lines[i - 1].strip().lower() if i > 0 else ""
            norun = "<!-- norun -->" in prev_line or "<!--norun-->" in prev_line
            is_setup = "<!-- setup -->" in prev_line or "<!--setup-->" in prev_line
            i += 1
            code_lines = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            blocks.append({
                "lang": lang,
                "code": "\n".join(code_lines),
                "norun": norun,
                "setup": is_setup,
            })
        i += 1
    return blocks


def run_python_block(code: str) -> tuple[bool, str]:
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False, encoding="utf-8") as tmp:
        tmp.write(code)
        tmp_path = Path(tmp.name)
    try:
        proc = subprocess.run(
            [sys.executable, str(tmp_path)],
            capture_output=True,
            text=True,
            timeout=5,
        )
        if proc.returncode != 0:
            return False, (proc.stderr or proc.stdout or f"exit {proc.returncode}").strip()[:200]
        return True, ""
    except subprocess.TimeoutExpired:
        return False, "Python block timed out (>5s)"
    finally:
        tmp_path.unlink(missing_ok=True)


def run_sql_blocks(sql_blocks: list[dict]) -> list[str]:
    errors = []
    if not sql_blocks:
        return errors
    conn = sqlite3.connect(":memory:")
    try:
        for idx, blk in enumerate(sql_blocks, 1):
            if blk["norun"]:
                continue
            try:
                conn.executescript(blk["code"])
            except Exception as exc:
                errors.append(f"SQL block #{idx} failed in SQLite: {exc}")
    finally:
        conn.close()
    return errors


def validate_file(path: Path, valid_topic_ids: set[str]) -> tuple[bool, list[str], dict]:
    raw = path.read_text(encoding="utf-8")
    errors = []
    fm, body = parse_frontmatter(raw)

    if fm is None:
        return False, ["Missing or malformed YAML frontmatter"], {"words": 0}

    expected_id = path.stem
    if fm["topic_id"] != expected_id:
        errors.append(f"frontmatter topic_id '{fm['topic_id']}' != filename '{expected_id}'")
    if fm["topic_id"] not in valid_topic_ids:
        errors.append(f"topic_id '{fm['topic_id']}' not found in topics_config.js")
    if not fm["skill"]:
        errors.append("Missing frontmatter 'skill'")
    if not fm["title"]:
        errors.append("Missing frontmatter 'title'")

    refs = fm["reference_links"]
    if not refs or not all(r.startswith("http://") or r.startswith("https://") for r in refs):
        errors.append("reference_links must be a non-empty list of http(s) URLs")

    # Section order check
    headings = extract_sections(body)
    h_names = [h[0] for h in headings]
    pos = -1
    for req in REQUIRED_SECTIONS:
        if req not in h_names:
            errors.append(f"Missing section '## {req}'")
        else:
            idx = h_names.index(req)
            if idx < pos:
                errors.append(f"Section '## {req}' is out of order")
            pos = idx

    # Interview questions count (5 to 8)
    if "Interview questions" in h_names:
        iq_idx = h_names.index("Interview questions")
        start = headings[iq_idx][2]
        end = headings[iq_idx + 1][1] if iq_idx + 1 < len(headings) else len(body)
        q_count, q_errs = count_interview_questions(body[start:end])
        errors.extend(q_errs)
        if not (5 <= q_count <= 8):
            errors.append(f"Expected 5-8 interview questions, found {q_count}")

    # Word count (600 to 1300)
    words = len(body.split())
    if not (600 <= words <= 1300):
        errors.append(f"Word count {words} outside [600, 1300]")

    # Placeholders
    m_ph = PLACEHOLDER_RE.search(body)
    if m_ph:
        errors.append(f"Found placeholder text '{m_ph.group(0)}'")

    # Code blocks
    blocks = extract_code_blocks(body)
    for idx, blk in enumerate(blocks, 1):
        if not blk["lang"]:
            errors.append(f"Code block #{idx} is missing a language tag")
        if blk["lang"] in ("python", "py") and not blk["norun"]:
            ok, err_msg = run_python_block(blk["code"])
            if not ok:
                errors.append(f"Python block #{idx} failed: {err_msg}")

    sql_blocks = [b for b in blocks if b["lang"] == "sql"]
    if sql_blocks:
        errors.extend(run_sql_blocks(sql_blocks))

    return len(errors) == 0, errors, {"words": words, "code_blocks": len(blocks)}


def main():
    parser = argparse.ArgumentParser(description="Validate SkillBridge markdown notes.")
    parser.add_argument("--prefix", default="", help="Optional filename prefix filter (e.g. 'dsa-')")
    args = parser.parse_args()

    valid_ids = load_valid_topic_ids()
    files = sorted(NOTES_DIR.glob("*.md"))
    if args.prefix:
        files = [f for f in files if f.name.startswith(args.prefix)]

    passed = 0
    failed = 0

    for f in files:
        ok, errs, meta = validate_file(f, valid_ids)
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {f.name} ({meta['words']} words, {meta.get('code_blocks', 0)} code blocks)")
        if ok:
            passed += 1
        else:
            failed += 1
            for e in errs:
                print(f"   - {e}")

    print(f"\nSummary: {passed} passed, {failed} failed (total {len(files)} files)")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
