---
topic_id: test-mocking-isolation
skill: Unit Testing & Debugging
title: Mocking External Dependencies
reference_links:
  - https://docs.python.org/3/library/unittest.mock.html
  - https://docs.python.org/3/library/unittest.html
---

## Overview

Real-world functions talk to databases, payment gateways, clocks, and third-party HTTP APIs. If your unit tests hit a live payment API or database, they become **slow, flaky, and unsafe** (nobody wants a unit test charging a real credit card!). **Mocking and dependency injection** let you replace external collaborators with fast, predictable test doubles.

## Key concepts

- **Why Isolate External Dependencies?**: Network calls can time out, rate-limit, or fail offline, and databases require setup/cleanup. Unit tests should verify *your* logic deterministically in milliseconds.
- **Test Doubles (Common Terms)**:
  - **Stub / Fake**: A lightweight stand-in returning canned data (e.g., an in-memory `dict` repository instead of PostgreSQL).
  - **Mock**: A configurable double that also records *how* it was called (`assert_called_once_with(...)`) so you can verify side effects like sending an email.
- **Dependency Injection vs. Patching**: Passing dependencies in (`OrderService(gateway=fake_gw)`) is cleaner and avoids fragile module-path patching; when code imports a dependency directly, `unittest.mock.patch` swaps it temporarily during the test.

| Double Type | Main Purpose | Example |
| --- | --- | --- |
| Fake | Working lightweight implementation | In-memory `FakeUserRepo` |
| Stub | Returns fixed/canned outputs | `Mock(return_value=200)` |
| Mock | Verifies interactions & call counts | `mailer.send.assert_called_once()` |

## Examples

### 1. Mocking an external weather/currency API with `unittest.mock`

```python
from unittest.mock import Mock

def convert_usd_to_inr(amount_usd, rate_client):
    if amount_usd < 0:
        raise ValueError("Amount cannot be negative")
    rate = rate_client.get_rate("USD", "INR")
    return round(amount_usd * rate, 2)

fake_client = Mock()
fake_client.get_rate.return_value = 84.5

inr = convert_usd_to_inr(10, fake_client)
fake_client.get_rate.assert_called_once_with("USD", "INR")
print("Converted:", inr)
# Expected output: Converted: 845.0
```

### 2. Testing retry/failure behavior without hitting a real network

```python
from unittest.mock import Mock

def send_with_status(gateway, payload):
    try:
        ok = gateway.post(payload)
        return "SENT" if ok else "REJECTED"
    except ConnectionError:
        return "RETRY_LATER"

broken_gateway = Mock()
broken_gateway.post.side_effect = ConnectionError("timeout")
print("On network drop:", send_with_status(broken_gateway, {"id": 1}))
# Expected output: On network drop: RETRY_LATER
```

## Common mistakes

- **Mocking everything—even the code you are supposed to test**: If you mock the core function itself, your test only verifies your mock returns what you told it to return. Only mock **boundaries** (DB, HTTP, filesystem, clock).
- **Over-specifying internal implementation details**: Asserting exact internal helper call sequences makes tests break on harmless refactors; prefer asserting observable outputs and boundary calls.
- **Patching the wrong import path with `@patch`**: In Python, patch where the name is **looked up** (e.g., `my_service.requests.get`), not where it is defined (`requests.get`).
- **Forgetting to test failure paths of external dependencies**: Mocks make it easy to simulate `TimeoutError` or HTTP `500`—always test those branches.

## Interview questions

1. **Why do we mock external APIs and databases in unit tests?**  
   To keep unit tests fast, deterministic, offline-safe, and free of side effects (like sending real emails or mutating production/shared databases), while letting us simulate rare failures like timeouts.

2. **What is the difference between a Stub (or Fake) and a Mock?**  
   A stub/fake provides pre-programmed responses or lightweight working storage so the unit under test can run. A mock additionally tracks calls made to it so tests can assert *that* and *how* an interaction happened.

3. **How does Dependency Injection make mocking easier?**  
   When a class accepts its collaborator (`repo`, `clock`, `http_client`) as a constructor or function parameter, tests can simply pass in a fake/mock without needing monkey-patching.

4. **What is the risk of over-mocking?**  
   If mocks diverge from real API behavior (for instance, returning a dict shape the real API never returns), unit tests pass while production fails—which is why integration tests are also needed.

5. **How do you test time-dependent logic (like token expiry) without `sleep()`?**  
   Inject a `clock` / `now_fn` parameter (or patch `time.time` / `datetime.now`) so tests can jump forward 10 minutes instantaneously.

## References

- [Python Standard Library — unittest.mock](https://docs.python.org/3/library/unittest.mock.html)
- [Python Standard Library — unittest](https://docs.python.org/3/library/unittest.html)
