---
topic_id: sd-rate-limiting-queues
skill: System Design Basics
title: Rate Limiting & Message Queues
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429
  - https://docs.python.org/3/library/collections.html#collections.deque
---

## Overview

Real-world APIs face two classic stability problems: **bursts of abusive or accidental traffic** (one client firing 1,000 requests/second) and **slow background tasks** (sending emails, generating PDFs, resizing videos) that would block HTTP responses if done synchronously. **Rate limiters** protect your system at the gate, while **message queues** decouple slow work into asynchronous background workers.

## Key concepts

- **Rate Limiting**: Caps how many requests a client (by IP, user ID, or API key) can make in a time window, returning **`429 Too Many Requests`** (often with a `Retry-After` header) when exceeded.
- **Common Rate-Limiting Algorithms**:
  - **Fixed Window Counter**: Counts requests in discrete buckets (e.g., `12:00–12:01`); simple, but allows a `2x` spike right across the minute boundary.
  - **Sliding Window Log**: Stores timestamps per user and counts those within `[now - window, now]`; accurate, uses more memory.
  - **Token Bucket**: Refills tokens at steady rate `r` up to capacity `B`; allows short controlled **bursts** while enforcing an average rate.
- **Message Queue (Async Processing)**: A producer pushes a lightweight job message onto a queue (e.g., RabbitMQ, SQS, Kafka, Redis Streams), returns `202 Accepted` immediately to the user, and worker processes pull and execute jobs at their own pace.
- **Retries & Dead-Letter Queues (DLQ)**: Failed jobs are retried with **exponential backoff**; jobs that still fail after `N` retries move to a **Dead-Letter Queue** for inspection instead of blocking the main queue.

| Mechanism | Primary Goal | User-Facing Signal |
| --- | --- | --- |
| Rate Limiter | Prevent abuse, protect downstream DB/APIs | `429 Too Many Requests` |
| Message Queue | Smooth traffic spikes, decouple slow tasks | `202 Accepted` + async completion |
| Dead-Letter Queue | Isolate poisoned/failing jobs | Alerting & manual replay |

## Examples

### 1. Token Bucket rate limiter

```python
class TokenBucket:
    def __init__(self, capacity, refill_per_sec):
        self.capacity = capacity
        self.refill_per_sec = refill_per_sec
        self.tokens = float(capacity)
        self.last_ts = 0.0

    def allow(self, now_sec):
        elapsed = max(0.0, now_sec - self.last_ts)
        self.tokens = min(self.capacity, self.tokens + elapsed * self.refill_per_sec)
        self.last_ts = now_sec
        if self.tokens >= 1.0:
            self.tokens -= 1.0
            return True
        return False

bucket = TokenBucket(capacity=2, refill_per_sec=1)
results = [bucket.allow(t) for t in [0.0, 0.1, 0.2, 1.3]]
print("Allowed:", results)
# Expected output: Allowed: [True, True, False, True]
```

### 2. Producer-consumer queue with retry to Dead-Letter Queue

```python
from collections import deque

def process_jobs(jobs, max_retries=2):
    queue = deque((job, 0) for job in jobs)
    completed, dlq = [], []
    while queue:
        job, tries = queue.popleft()
        if job["fail_until"] > tries:
            if tries + 1 < max_retries:
                queue.append((job, tries + 1))
            else:
                dlq.append(job["id"])
        else:
            completed.append(job["id"])
    return completed, dlq

done, dead = process_jobs([{"id": "email-1", "fail_until": 1}, {"id": "email-2", "fail_until": 5}])
print("Completed:", done, "| DLQ:", dead)
# Expected output: Completed: ['email-1'] | DLQ: ['email-2']
```

## Common mistakes

- **Storing rate-limit counters in local server memory behind a load balancer**: Each server counts independently, multiplying the effective limit by the number of servers. Use a centralized atomic store like Redis.
- **Not making queue consumers idempotent**: Message queues typically guarantee **at-least-once delivery**, meaning a job can occasionally be delivered twice; workers must handle duplicate delivery safely (e.g., checking an `idempotency_key` before charging a card).
- **Retrying failed jobs in a tight loop without backoff**: Hammers a struggling downstream service and makes an outage worse.
- **Ignoring queue depth / lack of DLQ**: One malformed message crashing a worker endlessly blocks all healthy jobs behind it unless moved to a DLQ.

## Interview questions

1. **Why do Token Bucket and Sliding Window beat a naive Fixed Window rate limiter?**  
   A fixed window allows up to `2x` the limit in a short burst spanning the boundary between two windows (e.g., 100 requests at `12:00:59` and 100 more at `12:01:01`). Sliding Window and Token Bucket enforce smooth limits across boundaries.

2. **When should you put work onto a message queue instead of running it inside the HTTP request?**  
   Whenever a task is slow or relies on external services not needed for the immediate UI response—such as sending emails/notifications, generating PDFs/exports, video transcoding, or indexing search embeddings.

3. **What is a Dead-Letter Queue (DLQ)?**  
   A separate queue where messages are routed after exceeding maximum retry attempts so they don't block normal queue processing and engineers can inspect or replay them later.

4. **Why must background job handlers be idempotent?**  
   Because network timeouts or worker restarts after processing (but before acknowledging the message) can cause the queue to redeliver the same job. Idempotency ensures re-running it produces the same final state without duplicate side effects.

5. **What HTTP status code should a rate-limited API return?**  
   `429 Too Many Requests`, ideally alongside a `Retry-After` header telling the client when to try again.

## References

- [MDN Web Docs — 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429)
- [Python Standard Library — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque)
