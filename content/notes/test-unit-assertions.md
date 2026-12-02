---
topic_id: test-unit-assertions
skill: Unit Testing & Debugging
title: Writing Unit Tests & Edge Cases
reference_links:
  - https://docs.python.org/3/library/unittest.html
  - https://docs.python.org/3/library/doctest.html
---

## Overview

A **unit test** verifies a single small function or class in isolation so bugs are caught immediately on your laptop instead of after deployment. In placement interviews, engineers are often asked: **"How would you test this function?"**—and interviewers specifically look for **Arrange-Act-Assert** structure and thoughtful **edge cases** (empty inputs, boundaries, invalid types, and error paths).

## Key concepts

- **AAA Pattern (Arrange, Act, Assert)**:
  1. **Arrange**: Prepare input data and expected result.
  2. **Act**: Call the unit under test.
  3. **Assert**: Verify the returned value, state change, or raised exception.
- **FIRST Principles**: Good unit tests are **Fast**, **Isolated** (no shared mutable state), **Repeatable**, **Self-validating** (pass/fail automatically), and **Timely**.
- **Edge Cases & Boundary Value Analysis**: Bugs hide at boundaries—empty lists `[]`, `0`, negative numbers, single-element inputs, exact cutoff values (`<` vs `<=`), and malformed inputs that should raise an exception.
- **Testing Exceptions (`assertRaises`)**: Verifying that invalid inputs fail loudly with the expected exception type is just as important as testing happy paths.

| Test Category | What It Checks | Example for `discount(price, pct)` |
| --- | --- | --- |
| Happy path | Typical valid input | `discount(1000, 10) == 900` |
| Boundary | `0%` or `100%` discount | `discount(1000, 0) == 1000` |
| Error path | Negative price or `pct > 100` | Raises `ValueError` |
| Empty / Null | `None` or missing required args | Raises `TypeError` / `ValueError` |

## Examples

### 1. Unit tests with `unittest` covering happy path, boundary, and error path

```python
import unittest

def apply_discount(price, pct):
    if price < 0 or not (0 <= pct <= 100):
        raise ValueError("Invalid price or discount percentage")
    return round(price * (100 - pct) / 100, 2)

class TestApplyDiscount(unittest.TestCase):
    def test_standard_discount(self):
        # Arrange & Act & Assert
        self.assertEqual(apply_discount(1000, 15), 850.0)

    def test_boundaries(self):
        self.assertEqual(apply_discount(500, 0), 500.0)
        self.assertEqual(apply_discount(500, 100), 0.0)

    def test_invalid_inputs_raise(self):
        with self.assertRaises(ValueError):
            apply_discount(-10, 10)
        with self.assertRaises(ValueError):
            apply_discount(100, 120)

suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestApplyDiscount)
result = unittest.TextTestRunner(verbosity=0).run(suite)
print("Tests run:", result.testsRun, "| Failures:", len(result.failures))
# Expected output: Tests run: 3 | Failures: 0
```

### 2. Checking empty and single-element edge cases

```python
def safe_average(nums):
    if not nums:
        return 0.0
    return sum(nums) / len(nums)

assert safe_average([]) == 0.0
assert safe_average([42]) == 42.0
assert safe_average([10, 20, 30]) == 20.0
print("All edge cases passed")
# Expected output: All edge cases passed
```

## Common mistakes

- **Testing only the happy path**: Passing `[1, 2, 3]` and ignoring `[]`, `None`, duplicates, or negative values leaves real-world bugs untouched.
- **Sharing mutable state across test methods**: If `test_a` mutates a global list and `test_b` depends on it, tests pass in one order and fail randomly in another; use `setUp()` or fresh local fixtures.
- **Writing tests without assertions**: Calling a function and printing the output is not an automated test; every test must assert an exact expected outcome.
- **Comparing floating-point numbers with `==` directly**: Use `assertAlmostEqual` for floats to avoid `0.1 + 0.2 != 0.3` precision surprises.

## Interview questions

1. **What is the Arrange-Act-Assert (AAA) pattern?**  
   It structures every test into three clear phases: **Arrange** sets up inputs and preconditions, **Act** invokes the function/method being tested, and **Assert** verifies the output or raised exception.

2. **What is Boundary Value Analysis?**  
   A testing technique focused on values right at and around input limits (e.g., `0`, `1`, `max - 1`, `max`, `max + 1`), because off-by-one bugs (`<` vs `<=`) cluster at boundaries.

3. **Why should unit tests be isolated and independent?**  
   If tests depend on execution order or shared external state, a failure in one test cascades into misleading failures in others and breaks parallel test runs.

4. **What is code coverage, and is 100% coverage enough on its own?**  
   Code coverage measures what percentage of lines/branches ran during tests. Even 100% line coverage does not guarantee bug-free code if assertions are weak or boundary conditions are untested.

5. **When should you test that a function raises an error?**  
   Whenever invalid inputs, unauthorized actions, or violated invariants are expected to fail explicitly—testing error paths ensures callers cannot silently receive corrupted results.

## References

- [Python Standard Library — unittest](https://docs.python.org/3/library/unittest.html)
- [Python Standard Library — doctest](https://docs.python.org/3/library/doctest.html)
