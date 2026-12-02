---
topic_id: test-integration-basics
skill: Unit Testing & Debugging
title: Unit vs Integration Testing
reference_links:
  - https://docs.python.org/3/library/unittest.html
  - https://docs.python.org/3/library/sqlite3.html
---

## Overview

Even if every single unit test passes with mocks, an app can still crash in production because a SQL query has a typo, two APIs disagree on a JSON field name, or middleware blocks a route. **Integration testing** verifies that multiple real components—such as your API handler, validation, and database—work together properly. Placement interviewers ask how **unit, integration, and end-to-end (E2E) tests** fit together in the **Testing Pyramid**.

## Key concepts

- **Unit Test**: Tests one function or class in isolation with external dependencies mocked/faked. Runs in milliseconds.
- **Integration Test**: Tests two or more real modules working together (e.g., API route + SQLite/Postgres test database, or service + file parser) to catch wiring, SQL, and serialization bugs.
- **End-to-End (E2E) Test**: Simulates a full user flow in a real browser (login -> click -> submit -> verify UI). High confidence, but slowest and most brittle.
- **The Testing Pyramid**: Have **many fast unit tests** at the base, a **moderate number of integration tests** in the middle for critical DB/API paths, and **a few focused E2E tests** at the top for core user journeys.

| Level | Scope | External I/O? | Speed | Main Value |
| --- | --- | --- | --- | --- |
| Unit | Single function/class | Mocked | Very fast (ms) | Logic & edge cases |
| Integration | Multi-module (API + DB) | Real test DB / local server | Medium (ms–sec) | Contracts, SQL, wiring |
| End-to-End (E2E) | Full app + browser UI | Real stack | Slow (sec–min) | Critical user flows |

## Examples

### 1. Integration test pairing business logic with a real SQLite database

Unlike a unit test with a mocked repo, this test runs the real SQL `INSERT` and `SELECT` together to verify schema, column names, and query logic match.

```python
import sqlite3
import unittest

def create_user(conn, email):
    conn.execute("INSERT INTO users (email) VALUES (?)", (email,))
    conn.commit()

def get_user_by_email(conn, email):
    row = conn.execute("SELECT id, email FROM users WHERE email = ?", (email,)).fetchone()
    return row

class TestUserRepoIntegration(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL)")

    def tearDown(self):
        self.conn.close()

    def test_create_and_fetch_user(self):
        create_user(self.conn, "asha@example.com")
        row = get_user_by_email(self.conn, "asha@example.com")
        self.assertIsNotNone(row)
        self.assertEqual(row[1], "asha@example.com")

suite = unittest.defaultTestLoader.loadTestsFromTestCase(TestUserRepoIntegration)
res = unittest.TextTestRunner(verbosity=0).run(suite)
print("Integration tests run:", res.testsRun, "| Failures:", len(res.failures))
# Expected output: Integration tests run: 1 | Failures: 0
```

## Common mistakes

- **Writing an "Ice Cream Cone" anti-pattern (mostly manual/E2E tests, few unit tests)**: Results in a slow, flaky test suite that takes 30 minutes to run and breaks on minor UI CSS tweaks.
- **Running integration tests against a shared production or staging database**: Pollutes real data and causes collisions between developers; use an isolated local/in-memory DB or ephemeral test container.
- **Assuming passing unit tests guarantee components integrate cleanly**: Mocks can hide schema mismatches (`userId` vs `user_id`) that only an integration test catches.
- **Not cleaning up test fixtures in `tearDown`**: Leftover rows or open connections cause subsequent tests to fail.

## Interview questions

1. **What is the main difference between a unit test and an integration test?**  
   A unit test checks a single isolated unit of code with external dependencies mocked, whereas an integration test verifies that multiple real components (such as an API handler and a database) interact correctly together.

2. **Explain the Testing Pyramid.**  
   It recommends a large base of fast, cheap unit tests, a smaller middle layer of integration tests for component boundaries, and a small top layer of end-to-end tests for critical user journeys.

3. **Give an example of a bug that unit tests miss but an integration test catches.**  
   A SQL query referencing a misspelled column name (`user_email` instead of `email`), or a JSON serialization mismatch between backend and frontend—both pass unit tests if the DB/API layer was mocked.

4. **Why should integration tests use isolated databases or transactions that roll back?**  
   So each test starts from a known clean state and concurrent test runs never interfere with one another or corrupt shared data.

5. **What is regression testing?**  
   Re-running existing automated tests after a code change to ensure new features or bug fixes did not accidentally break previously working functionality.

## References

- [Python Standard Library — unittest](https://docs.python.org/3/library/unittest.html)
- [Python Standard Library — sqlite3](https://docs.python.org/3/library/sqlite3.html)
