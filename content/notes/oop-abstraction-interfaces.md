---
topic_id: oop-abstraction-interfaces
skill: Object-Oriented Programming (OOP)
title: Abstract Classes vs Interfaces
reference_links:
  - https://docs.python.org/3/library/abc.html
  - https://docs.python.org/3/library/typing.html#typing.Protocol
---

## Overview

"What is the difference between an abstract class and an interface?" is one of the highest-frequency OOP questions in campus placements. Both tools let you define **contracts**—what a component must do—without tying callers to a concrete implementation. Knowing when to share partial base code via an abstract class versus defining a lightweight capability contract via an interface is essential for clean system and LLD interviews.

## Key concepts

- **Abstraction**: Exposing only the essential contract to callers while hiding concrete implementation details.
- **Abstract Class**: A class that **cannot be instantiated directly** and can contain both **abstract methods** (must be implemented by subclasses) and **concrete methods / state** (shared implementation). In Python, use `abc.ABC` and `@abstractmethod`.
- **Interface**: A pure behavioral contract with no instance state. A class can implement **multiple interfaces** (Java `implements`, TypeScript `implements`, Python `typing.Protocol` or pure `ABC` mixins), avoiding single-inheritance limits.
- **Duck Typing & `Protocol`**: Python supports structural subtyping via `typing.Protocol`—any class implementing the required methods satisfies the interface without even inheriting from it.

| Aspect | Abstract Class | Interface / Protocol |
| --- | --- | --- |
| Can be instantiated? | No | No |
| Holds instance state/constructors? | Yes | Usually no (contract only) |
| Concrete helper methods? | Yes | Limited (default/mixin methods) |
| Multiple inheritance? | Single base in Java/C# | A class can implement many |
| Best used for | Shared base identity + partial code | Capability contracts (`Printable`, `Payable`) |

## Examples

### 1. Abstract Base Class with shared template logic (`abc.ABC`)

```python
from abc import ABC, abstractmethod

class PaymentProcessor(ABC):
    def process(self, amount):
        if amount <= 0:
            raise ValueError("Amount must be positive")
        return self.charge(amount)

    @abstractmethod
    def charge(self, amount):
        pass

class UpiProcessor(PaymentProcessor):
    def charge(self, amount):
        return f"Paid ₹{amount} via UPI"

class CardProcessor(PaymentProcessor):
    def charge(self, amount):
        return f"Paid ₹{amount} via Card"

for proc in (UpiProcessor(), CardProcessor()):
    print(proc.process(500))
# Expected output:
# Paid ₹500 via UPI
# Paid ₹500 via Card
```

### 2. Verifying abstract instantiation is blocked

```python
from abc import ABC, abstractmethod

class Notifier(ABC):
    @abstractmethod
    def send(self, msg):
        pass

try:
    Notifier()
except TypeError as err:
    print("Blocked:", type(err).__name__)
# Expected output: Blocked: TypeError
```

## Common mistakes

- **Trying to instantiate an abstract class**: Any class with unimplemented `@abstractmethod`s raises `TypeError` (in Python) or fails compilation (in Java/C++).
- **Forgetting to implement every abstract method in a concrete subclass**: Missing even one abstract method leaves the subclass abstract as well.
- **Putting unrelated methods into one giant interface**: Violates Interface Segregation—split fat interfaces into small capability contracts.
- **Using an abstract class when there is no shared state or code**: If subclasses only share a method signature, an interface or `Protocol` is lighter and more flexible.

## Interview questions

1. **When should you choose an abstract class over an interface?**  
   Choose an abstract class when closely related classes share common state, constructors, or concrete helper methods alongside abstract hooks. Choose an interface when unrelated classes need to support a common capability contract.

2. **Can an abstract class have a constructor?**  
   Yes. Even though you cannot instantiate the abstract class directly, its constructor runs via `super()` when a concrete subclass is instantiated to initialize shared fields.

3. **Can an abstract class have zero abstract methods?**  
   Yes, in languages like Java (`abstract class`), marking a class abstract without abstract methods still prevents direct instantiation when you only want subclasses created.

4. **Why do Java and C# allow implementing multiple interfaces but extending only one class?**  
   Multiple class inheritance can cause state and method ambiguity (the Diamond Problem), whereas interfaces primarily define method contracts without conflicting instance fields.

5. **How does Python represent interfaces?**  
   Either via an `abc.ABC` containing only `@abstractmethod`s (nominal typing) or `typing.Protocol` (structural typing / static duck typing).

## References

- [Python Standard Library — abc (Abstract Base Classes)](https://docs.python.org/3/library/abc.html)
- [Python Standard Library — typing.Protocol](https://docs.python.org/3/library/typing.html#typing.Protocol)
