---
topic_id: oop-solid-principles
skill: Object-Oriented Programming (OOP)
title: SOLID Design Principles
reference_links:
  - https://docs.python.org/3/library/abc.html
  - https://docs.python.org/3/tutorial/classes.html
---

## Overview

**SOLID** is a set of five object-oriented design principles introduced to keep codebases modular, testable, and easy to change as requirements grow. In placement and internship interviews (especially for SDE roles), interviewers often ask you to explain SOLID with a concrete example or refactor a rigid `if/elif` class using Open/Closed and Dependency Inversion.

## Key concepts

- **S — Single Responsibility Principle (SRP)**: A class should have **one reason to change** (e.g., separate invoice calculation from PDF rendering and email sending).
- **O — Open/Closed Principle (OCP)**: Software entities should be **open for extension, closed for modification**—add new behavior by adding a new subclass/strategy rather than editing existing `if/elif` chains.
- **L — Liskov Substitution Principle (LSP)**: Subtypes must be **substitutable for their base types** without breaking caller assumptions (e.g., don't make `ReadOnlyFile` inherit `WritableFile.write()` and throw an error).
- **I — Interface Segregation Principle (ISP)**: Prefer **small, focused interfaces** over one bloated interface so clients aren't forced to implement methods they don't use.
- **D — Dependency Inversion Principle (DIP)**: High-level business logic should depend on **abstractions**, not concrete low-level implementations (pass dependencies in via constructor injection).

| Letter | Principle | Core Question to Ask |
| --- | --- | --- |
| **S** | Single Responsibility | Does this class mix business logic, DB I/O, and formatting? |
| **O** | Open / Closed | Can I add a new variant without editing core code? |
| **L** | Liskov Substitution | Does every subclass honor the parent's contract? |
| **I** | Interface Segregation | Are subclasses forced to stub out unused methods? |
| **D** | Dependency Inversion | Can I swap the DB/mailer in tests via an interface? |

## Examples

### 1. Open/Closed Principle (OCP): Extensible discount rules

Instead of a growing `if/elif` block inside `Checkout`, pass a discount rule object.

```python
from abc import ABC, abstractmethod

class DiscountRule(ABC):
    @abstractmethod
    def apply(self, total):
        pass

class StudentDiscount(DiscountRule):
    def apply(self, total):
        return total * 0.9

class FestivalDiscount(DiscountRule):
    def apply(self, total):
        return max(0, total - 200)

def final_bill(total, rule: DiscountRule):
    return rule.apply(total)

print("Student bill:", final_bill(1000, StudentDiscount()))
print("Festival bill:", final_bill(1000, FestivalDiscount()))
# Expected output:
# Student bill: 900.0
# Festival bill: 800
```

### 2. Dependency Inversion (DIP): Injecting storage into a service

```python
class InMemoryRepo:
    def __init__(self):
        self.items = []

    def save(self, item):
        self.items.append(item)

class OrderService:
    def __init__(self, repo):
        self.repo = repo  # depends on abstraction/duck-typed repo, not hardcoded SQL

    def place_order(self, order_id):
        self.repo.save(order_id)

repo = InMemoryRepo()
service = OrderService(repo)
service.place_order("ORD-101")
print("Saved orders:", repo.items)
# Expected output: Saved orders: ['ORD-101']
```

## Common mistakes

- **Interpreting SRP as "one method per class"**: SRP means one cohesive **responsibility/actor**, not splitting every helper function into its own file.
- **Violating LSP with Square inheriting Rectangle**: Setting `width` on a `Square` silently mutates `height`, breaking callers that expect `rect.set_width(5); rect.set_height(4)` to yield area `20`.
- **Creating premature abstractions everywhere**: Don't add 5 interfaces for a 30-line script with only one implementation; apply SOLID where variation or test isolation is genuinely needed.
- **Hardcoding `new MySQLDatabase()` inside business services**: Makes unit testing impossible without a live database; inject the repository instead.

## Interview questions

1. **Explain the Single Responsibility Principle with a real example.**  
   An `Invoice` class should calculate totals, while separate `InvoicePrinter` and `InvoiceRepository` classes handle formatting and database persistence so a layout change never risks breaking tax math.

2. **How does the Open/Closed Principle reduce bugs?**  
   New features (like a new payment method or shipping rule) are added as new classes implementing an existing abstraction, leaving tested core code untouched.

3. **Give a classic example of a Liskov Substitution violation.**  
   Having `Penguin` inherit from `Bird` with a `fly()` method that raises `UnsupportedOperationException`. Callers iterating over `Bird` objects and calling `bird.fly()` will crash. Instead, separate `Flyable` as a capability.

4. **What is the difference between Interface Segregation and Single Responsibility?**  
   SRP applies to class cohesion (one reason to change), whereas ISP applies to interface design (don't force callers or implementers to depend on methods they don't use).

5. **How does Dependency Inversion make unit testing easier?**  
   Because high-level services accept abstractions (e.g., a `Mailer` or `Repo` interface) via constructor injection, tests can pass a fast in-memory fake instead of hitting real email servers or databases.

## References

- [Python Standard Library — abc](https://docs.python.org/3/library/abc.html)
- [Python Tutorial — Classes](https://docs.python.org/3/tutorial/classes.html)
