---
topic_id: test-debugging-breakpoints
skill: Unit Testing & Debugging
title: Breakpoints, Stack Traces & Logs
reference_links:
  - https://docs.python.org/3/library/pdb.html
  - https://docs.python.org/3/library/logging.html
---

## Overview

Writing code takes a fraction of an engineer's week—**reading stack traces, reproducing bugs, and debugging** takes the rest. Placement interviewers frequently ask how you track down a production bug you cannot reproduce locally, how to read a **stack trace**, when to use **breakpoints** vs. **structured logs**, and why swallowing exceptions silently is dangerous.

## Key concepts

- **Reading a Stack Trace (Traceback)**: Shows the exact chain of function calls leading to an error. In Python, the **most recent call (where the error occurred) is at the bottom**; in Java/JavaScript, the top frame is usually where the error was thrown.
- **Breakpoints & Step Debugging**: Pausing execution at a chosen line (`breakpoint()` / IDE red dot) lets you inspect local variables, step **Over** (`n`), step **Into** (`s`) a function, or step **Out**, plus set **conditional breakpoints** (pause only when `user_id == 42`).
- **Structured Logging (`logging`) vs. `print()`**: `logging` supports severity levels (`DEBUG`, `INFO`, `WARNING`, `ERROR`), timestamps, and easy filtering in production without editing source code.
- **Binary Search Debugging (Bisecting)**: When a bug appears in a 200-line flow or recent commits, check the midpoint state (or run `git bisect`) to halve the search space quickly.

| Tool / Technique | Best Used For | Key Advantage |
| --- | --- | --- |
| Stack Trace | Immediate crash diagnosis | Pinpoints file, line, and call chain |
| Breakpoint (`pdb`) | Local logic / loop state bugs | Inspect variables live without editing code |
| Structured Logs | Production / async / multi-user bugs | Captures context without pausing users |
| `git bisect` | Regression introduced recently | Finds culprit commit in `O(log N)` steps |

## Examples

### 1. Capturing and inspecting a traceback cleanly

```python
import traceback

def divide_items(a, b):
    return a / b

def process_batch():
    return divide_items(10, 0)

try:
    process_batch()
except ZeroDivisionError as exc:
    tb_lines = traceback.format_exc().strip().splitlines()
    print("Error:", type(exc).__name__, "| Frames:", len(tb_lines))
# Expected output: Error: ZeroDivisionError | Frames: 6
```

### 2. Using severity levels with `logging`

```python
import logging

logger = logging.getLogger("skillbridge_demo")
logger.setLevel(logging.WARNING)
handler = logging.StreamHandler()
handler.setFormatter(logging.Formatter("%(levelname)s:%(message)s"))
logger.handlers = [handler]

logger.info("This debug/info line is filtered out at WARNING level")
logger.warning("Low disk space warning")
# Expected output (stderr): WARNING:Low disk space warning
```

## Common mistakes

- **Using bare `except Exception: pass`**: Silently hides bugs and makes failures impossible to diagnose later; always log the error or let it surface.
- **Logging sensitive data (passwords, API keys, JWTs, personal PII)**: Production logs are often shared across monitoring tools; redact secrets before logging.
- **Looking only at the first line of a stack trace**: The real bug is often one or two frames up in *your* code that passed `None` into a library function.
- **Changing three things at once while debugging**: Make one hypothesis, test one change, and verify before moving on.

## Interview questions

1. **How do you approach debugging a bug that only happens in production and not on your laptop?**  
   Check production logs and stack traces with request IDs, compare environment variables/configs and data edge cases, write a minimal failing unit test reproducing the production input, and fix it cleanly.

2. **What is a conditional breakpoint, and when is it useful?**  
   A breakpoint that pauses execution only when a boolean expression is true (such as `i == 999` or `order_id == 'X'`), saving you from stepping through 998 normal loop iterations manually.

3. **Why is `logging` better than `print()` in real applications?**  
   `logging` provides severity levels (`INFO`, `WARNING`, `ERROR`), timestamps, configurable output targets (files/stdout/log aggregators), and runtime level toggling without modifying code.

4. **What is the difference between Step Over, Step Into, and Step Out in a debugger?**  
   **Step Into** enters the called function on the current line; **Step Over** runs the called function as one step and pauses on the next line in the current function; **Step Out** finishes the rest of the current function and pauses back in its caller.

5. **How does `git bisect` help in debugging?**  
   Given a known good commit and a broken commit, `git bisect` performs binary search across commits so you can pinpoint the exact commit that introduced a regression in `O(log N)` tests.

## References

- [Python Standard Library — pdb (The Python Debugger)](https://docs.python.org/3/library/pdb.html)
- [Python Standard Library — logging](https://docs.python.org/3/library/logging.html)
