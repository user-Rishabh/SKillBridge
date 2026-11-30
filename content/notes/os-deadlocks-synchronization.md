---
topic_id: os-deadlocks-synchronization
skill: Operating Systems & DBMS
title: Deadlocks, Mutexes & Semaphores
reference_links:
  - https://docs.python.org/3/library/threading.html#lock-objects
  - https://docs.python.org/3/library/threading.html#semaphore-objects
---

## Overview

Whenever multiple threads or processes access shared data, **race conditions** and **deadlocks** can silently corrupt data or freeze an application. In campus placements, interviewers frequently test whether you know the **4 Coffman conditions for deadlock**, the **difference between a mutex and a semaphore**, and practical ways to prevent deadlocks (like consistent lock ordering).

## Key concepts

- **Critical Section & Race Condition**: A **critical section** is code accessing shared mutable state. A **race condition** happens when final output depends on the unpredictable timing of interleaved threads.
- **Mutex (Mutual Exclusion Lock)**: Has strict **ownership**—only the thread that locked (`acquire`) a mutex should unlock (`release`) it. Protects exclusive access to a resource.
- **Semaphore**: A signaling/counting primitive initialized to `N` permits (`wait`/`P` decrements, `signal`/`V` increments). A **counting semaphore** limits concurrent access to `N` resources (e.g., a pool of `5` DB connections); a **binary semaphore** (`N=1`) can signal between threads without strict ownership.
- **Four Necessary Conditions for Deadlock (Coffman Conditions)** — *all four must hold simultaneously*:
  1. **Mutual Exclusion**: At least one resource is non-shareable.
  2. **Hold and Wait**: A thread holds one resource while waiting for another.
  3. **No Preemption**: Resources cannot be forcibly taken away.
  4. **Circular Wait**: `T1` waits for `T2`, and `T2` waits for `T1` in a cycle.

| Mechanism | Ownership? | Purpose | Typical Use |
| --- | --- | --- | --- |
| Mutex (`Lock`) | Yes (locking thread unlocks) | Exclusive access | Protecting shared counter/map |
| Binary Semaphore | No (any thread can signal) | Event signaling | Producer-consumer notification |
| Counting Semaphore | No | Limit concurrency to `N` | Connection pool of size `N` |

## Examples

### 1. Eliminating a race condition with a `Lock` (mutex)

```python
import threading

counter = 0
lock = threading.Lock()

def increment(n):
    global counter
    for _ in range(n):
        with lock:
            counter += 1

threads = [threading.Thread(target=increment, args=(5000,)) for _ in range(4)]
for t in threads:
    t.start()
for t in threads:
    t.join()

print("Final counter:", counter)
# Expected output: Final counter: 20000
```

### 2. Breaking circular wait with global lock ordering

If Thread 1 locks `(A, B)` and Thread 2 locks `(B, A)`, they can deadlock. Sorting locks by a global ID guarantees a cycle can never form.

```python
import threading

lock_a = threading.Lock()
lock_b = threading.Lock()

def safe_transfer(first, second):
    # Order by object id so every thread acquires locks in the exact same sequence
    ordered = sorted([first, second], key=id)
    with ordered[0]:
        with ordered[1]:
            return "transferred safely"

print(safe_transfer(lock_a, lock_b))
# Expected output: transferred safely
```

## Common mistakes

- **Acquiring multiple locks in inconsistent order**: Thread 1 acquires `A -> B` while Thread 2 acquires `B -> A`, creating a classic circular-wait deadlock.
- **Forgetting to release a lock when an exception occurs**: Always use `with lock:` (or `try/finally`) instead of manual `acquire()` / `release()`.
- **Confusing Deadlock with Livelock and Starvation**: In a **deadlock**, threads are blocked forever; in a **livelock**, threads keep changing state in response to each other without making progress; in **starvation**, a runnable thread never gets scheduled.
- **Calling blocking I/O while holding a hot mutex**: Holding a lock across a slow network or disk call stalls every other thread waiting on that lock.

## Interview questions

1. **What are the four necessary conditions for a deadlock to occur?**  
   Mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one of the four prevents deadlock.

2. **How do you prevent circular wait in practice?**  
   Assign a strict global order to all lockable resources (such as ascending account IDs) and require every thread to acquire locks in that order.

3. **What is the difference between a mutex and a binary semaphore?**  
   A mutex has **ownership**: only the thread that acquired it can release it, making it ideal for mutual exclusion. A semaphore is a **signaling** mechanism where one thread can call `signal()` (`release`) even if another thread called `wait()` (`acquire`).

4. **What is the Banker's Algorithm used for?**  
   It is a deadlock-avoidance algorithm that checks before granting a resource request whether the system remains in a **safe state** (where every process can still finish without deadlocking).

5. **What is the difference between deadlock prevention, avoidance, and detection?**  
   Prevention eliminates one of the 4 Coffman conditions structurally; avoidance checks each request dynamically (e.g., Banker's Algorithm); detection lets deadlocks happen, periodically runs a cycle check on the wait-for graph, and recovers by aborting or rolling back a process.

## References

- [Python Standard Library — Lock Objects](https://docs.python.org/3/library/threading.html#lock-objects)
- [Python Standard Library — Semaphore Objects](https://docs.python.org/3/library/threading.html#semaphore-objects)
