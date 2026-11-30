---
topic_id: oop-common-patterns
skill: Object-Oriented Programming (OOP)
title: Singleton, Factory & Strategy Patterns
reference_links:
  - https://docs.python.org/3/library/threading.html#lock-objects
  - https://docs.python.org/3/tutorial/classes.html
---

## Overview

Design patterns are reusable solutions to recurring object-oriented design problems. For campus placements and entry-level SDE interviews, you do not need to memorize all 23 Gang of Four patterns—just three high-value patterns appear repeatedly: **Singleton** (creational), **Factory** (creational), and **Strategy** (behavioral). Understanding their intent, implementation, and tradeoffs is enough for almost any fresher design round.

## Key concepts

- **Singleton Pattern**: Ensures a class has **only one shared instance** and provides a global access point (e.g., configuration loader, connection pool). In multi-threaded apps, creation must be **thread-safe** using a lock.
- **Factory Pattern**: Centralizes object creation behind a function or factory class so callers ask for an object by type/config without coupling to concrete constructors (`new CreditCard()` vs `PaymentFactory.create("card")`).
- **Strategy Pattern**: Encapsulates a family of interchangeable algorithms behind a common interface so the host object can swap behavior at runtime without `if/elif` chains (e.g., sorting strategies, pricing calculators, notification channels).

| Pattern | Category | Problem It Solves |
| --- | --- | --- |
| **Singleton** | Creational | Share one coordinated resource/config instance |
| **Factory** | Creational | Decouple object creation from caller code |
| **Strategy** | Behavioral | Swap algorithms cleanly at runtime |

## Examples

### 1. Thread-safe Singleton

```python
import threading

class AppConfig:
    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance.env = "production"
        return cls._instance

c1 = AppConfig()
c2 = AppConfig()
print("Same instance:", c1 is c2, "| env:", c1.env)
# Expected output: Same instance: True | env: production
```

### 2. Factory + Strategy together

A factory selects the right shipping strategy, and `Order` executes it without knowing the concrete class.

```python
class StandardShipping:
    def cost(self, weight_kg):
        return 40 + 10 * weight_kg

class ExpressShipping:
    def cost(self, weight_kg):
        return 100 + 25 * weight_kg

def shipping_factory(mode):
    strategies = {
        "standard": StandardShipping,
        "express": ExpressShipping,
    }
    if mode not in strategies:
        raise ValueError(f"Unknown shipping mode: {mode}")
    return strategies[mode]()

strategy = shipping_factory("express")
print("Express cost for 2 kg:", strategy.cost(2))
# Expected output: Express cost for 2 kg: 150
```

## Common mistakes

- **Overusing Singleton as a hidden global variable**: Singletons make unit tests harder to isolate because state persists across tests. Prefer dependency injection when possible.
- **Writing a non-thread-safe Singleton**: Checking `if cls._instance is None` without a lock allows two threads to construct two separate instances simultaneously.
- **Confusing Factory and Strategy**: A **Factory** decides *which object to create*, while a **Strategy** swaps *how an operation is performed* at runtime.
- **Leaving `if/elif` chains inside business logic instead of Strategy**: Scattering `if mode == ...` across multiple methods duplicates branching; Strategy keeps each algorithm self-contained.

## Interview questions

1. **Why is double-checked locking used in a thread-safe Singleton?**  
   The outer `if _instance is None` check avoids acquiring the expensive lock on every read once the instance exists, while the inner check inside `with _lock:` guarantees only the first thread creates the instance.

2. **What are the downsides of the Singleton pattern?**  
   It introduces hidden global state, couples callers to a concrete class, and makes parallel or isolated unit testing harder unless reset or injected.

3. **How does the Factory pattern support the Open/Closed Principle?**  
   Callers depend only on the factory and the returned abstraction; adding a new product class only requires registering it in the factory without modifying caller code.

4. **Give a real-world example where the Strategy pattern is useful.**  
   A checkout service supporting multiple payment gateways (UPI, Card, NetBanking) or a navigation app switching route calculation between fastest, shortest, and toll-free strategies.

5. **In Python, can functions replace Strategy classes?**  
   Yes. Because Python functions are first-class objects, passing a callable (`strategy_fn`) directly often achieves the Strategy pattern with less boilerplate when no per-strategy state is needed.

## References

- [Python Standard Library — threading.Lock](https://docs.python.org/3/library/threading.html#lock-objects)
- [Python Tutorial — Classes](https://docs.python.org/3/tutorial/classes.html)
