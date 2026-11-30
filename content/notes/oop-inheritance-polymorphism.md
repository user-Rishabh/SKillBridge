---
topic_id: oop-inheritance-polymorphism
skill: Object-Oriented Programming (OOP)
title: Inheritance & Polymorphism
reference_links:
  - https://docs.python.org/3/tutorial/classes.html#inheritance
  - https://docs.python.org/3/library/functions.html#super
---

## Overview

Inheritance and polymorphism let you reuse shared logic across related types and write generic code that works seamlessly with new subclasses. In fresher interviews, you will frequently be asked to distinguish **compile-time polymorphism (overloading)** from **runtime polymorphism (overriding)**, explain `super()`, and discuss why **composition** is often safer than deep inheritance trees.

## Key concepts

- **Inheritance (`IS-A` relationship)**: A child (derived) class inherits attributes and methods from a parent (base) class and can extend or override them. Use inheritance only when the subclass truly is a specialized version of the parent.
- **`super()`**: Calls the parent class's method or constructor, ensuring parent initialization runs cleanly and respecting **Method Resolution Order (MRO)** in multiple inheritance.
- **Method Overriding (Runtime Polymorphism)**: A subclass redefines a method with the same signature as its parent. Which implementation runs is decided at **runtime** based on the actual object type.
- **Method Overloading (Compile-Time Polymorphism)**: Defining multiple methods with the same name but different parameter lists (supported directly in Java/C++; simulated in Python via default arguments or `@singledispatch`).
- **Composition (`HAS-A` relationship)**: Building complex behavior by holding instances of other classes as attributes rather than subclassing. Prefer composition when classes only share a capability rather than an `IS-A` identity.

| Feature | Overloading | Overriding |
| --- | --- | --- |
| Where it happens | Same class | Parent and child classes |
| Method signature | Different parameters | Same name and parameters |
| Binding time | Compile time (Java/C++) | Runtime (dynamic dispatch) |
| Goal | Convenience for different inputs | Specialized subclass behavior |

## Examples

### 1. Runtime polymorphism via method overriding and `super()`

```python
class Employee:
    def __init__(self, name, base_pay):
        self.name = name
        self.base_pay = base_pay

    def monthly_pay(self):
        return self.base_pay

class SalesEmployee(Employee):
    def __init__(self, name, base_pay, bonus):
        super().__init__(name, base_pay)
        self.bonus = bonus

    def monthly_pay(self):
        return super().monthly_pay() + self.bonus

staff = [Employee("Asha", 30000), SalesEmployee("Kiran", 25000, 8000)]
for person in staff:
    print(f"{person.name}: {person.monthly_pay()}")
# Expected output:
# Asha: 30000
# Kiran: 33000
```

### 2. Checking `isinstance` and `issubclass`

```python
class Vehicle:
    def move(self):
        return "moving"

class ElectricCar(Vehicle):
    def move(self):
        return "gliding silently"

car = ElectricCar()
print("Is Vehicle:", isinstance(car, Vehicle))
print("Subclass:", issubclass(ElectricCar, Vehicle))
# Expected output:
# Is Vehicle: True
# Subclass: True
```

## Common mistakes

- **Forgetting to call `super().__init__(...)` in a child constructor**: Leaves parent-initialized attributes missing, causing `AttributeError` later.
- **Overusing inheritance when `HAS-A` (composition) fits better**: Making `Stack` inherit from `ArrayList` exposes unwanted list methods like `insert(index, val)`; wrapping a list privately is cleaner.
- **Changing method return contract or breaking Liskov Substitution**: A subclass override that unexpectedly raises `NotImplementedError` or returns an incompatible type breaks polymorphic callers.
- **Assuming Python supports C++/Java-style method overloading**: Defining `def add(a, b)` followed by `def add(a, b, c)` in the same Python class simply overwrites the first definition.

## Interview questions

1. **What is the difference between compile-time and runtime polymorphism?**  
   Compile-time polymorphism (method/operator overloading) resolves which function to call during compilation based on argument types/counts. Runtime polymorphism (method overriding) resolves the call dynamically at runtime using the actual object's class.

2. **Why does C++ need the `virtual` keyword for runtime polymorphism, whereas Java and Python do not?**  
   In C++, member functions use static binding by default for speed unless marked `virtual`. In Java (non-static/non-final methods) and Python, methods are dynamically dispatched by default.

3. **What is the Diamond Problem in multiple inheritance, and how do languages handle it?**  
   When class `D` inherits from `B` and `C`, and both inherit from `A`, calling an overridden method from `A` can be ambiguous. Java avoids it by disallowing multiple class inheritance; C++ uses `virtual` inheritance; Python resolves it deterministically using **C3 linearization (MRO)**.

4. **When should you prefer composition over inheritance?**  
   Whenever the relationship is `HAS-A` rather than `IS-A`, or when you want to swap behavior dynamically at runtime without creating a rigid multi-level class hierarchy.

5. **Can private methods or static methods be overridden?**  
   No. Private methods are not visible to subclasses (in Java/C++), and static methods belong to the class rather than an instance, so they are hidden rather than polymorphically overridden.

## References

- [Python Tutorial — Inheritance](https://docs.python.org/3/tutorial/classes.html#inheritance)
- [Python Built-in Functions — super](https://docs.python.org/3/library/functions.html#super)
