---
topic_id: oop-classes-encapsulation
skill: Object-Oriented Programming (OOP)
title: Classes, Objects & Encapsulation
reference_links:
  - https://docs.python.org/3/tutorial/classes.html
  - https://docs.python.org/3/library/functions.html#property
---

## Overview

Object-Oriented Programming organizes software around **data and the behavior that operates on that data**, rather than loose functions and global variables. In campus placement interviews (TCS, Infosys, product companies), the very first OOP question is almost always about **classes, objects, constructors, and encapsulation**. Understanding how to protect internal state and enforce invariants separates clean maintainable code from fragile scripts.

## Key concepts

- **Class vs. Object**: A **class** is a blueprint defining attributes (state) and methods (behavior). An **object** is a concrete instance created in memory from that blueprint, with its own independent attribute values.
- **Constructor (`__init__` in Python)**: Runs when an object is instantiated to initialize its state and validate initial arguments so an invalid object is never created.
- **Encapsulation**: Bundling data and methods together while restricting direct external modification of internal fields. External callers interact through controlled public methods or properties instead of mutating fields directly.
- **Access Control Conventions**: Java and C++ enforce `private`, `protected`, and `public` at compile time. Python uses naming conventions: `_internal` signals protected/internal use, and `__mangled` triggers name-mangling (`_ClassName__field`) to prevent accidental overrides.
- **Getters, Setters & `@property`**: Let you validate updates (e.g., rejecting negative bank balances) without changing how callers read or assign attributes.

| Concept | Purpose | Interview Example |
| --- | --- | --- |
| Class | Blueprint for state + behavior | `BankAccount` definition |
| Object | Runtime instance in heap memory | `acct = BankAccount("Asha", 500)` |
| Encapsulation | Hide internal state, validate writes | Private `_balance` + `deposit()` |
| Class Attribute | Shared across all instances | `bank_name = "SkillBank"` |
| Instance Attribute | Unique to each object | `self._balance` |

## Examples

### 1. Encapsulating balance validation with `@property`

Preventing invalid state (`balance < 0`) inside the class ensures no external caller can corrupt the account.

```python
class BankAccount:
    bank_name = "SkillBank"  # class attribute shared by all accounts

    def __init__(self, owner, initial_balance=0):
        if initial_balance < 0:
            raise ValueError("Initial balance cannot be negative")
        self.owner = owner
        self._balance = initial_balance

    @property
    def balance(self):
        return self._balance

    def deposit(self, amount):
        if amount <= 0:
            raise ValueError("Deposit must be positive")
        self._balance += amount

    def withdraw(self, amount):
        if amount <= 0 or amount > self._balance:
            raise ValueError("Invalid withdrawal amount")
        self._balance -= amount

acct = BankAccount("Riya", 1000)
acct.deposit(500)
acct.withdraw(300)
print(f"{acct.owner} balance:", acct.balance)
# Expected output: Riya balance: 1200
```

### 2. Instance vs. mutable class attributes

Putting a mutable list on the class itself shares that list across every instance; always initialize mutable collections inside `__init__`.

```python
class StudentRecord:
    def __init__(self, name):
        self.name = name
        self.courses = []  # fresh list per object

    def enroll(self, course):
        self.courses.append(course)

s1 = StudentRecord("Aman")
s2 = StudentRecord("Neha")
s1.enroll("DBMS")
print("Aman:", s1.courses, "| Neha:", s2.courses)
# Expected output: Aman: ['DBMS'] | Neha: []
```

## Common mistakes

- **Using mutable class attributes (e.g., `courses = []` at class body level)**: Every instance ends up sharing and mutating the same list. Initialize per-object collections inside `__init__`.
- **Exposing raw mutable internal collections from a getter**: Returning `self._items` directly lets callers mutate internal state via `.append()`; return a copy (`list(self._items)`) or tuple when strict isolation matters.
- **Confusing encapsulation with data-hiding only**: Encapsulation is both **bundling** data with behavior and **protecting invariants**, not blindly generating trivial getters and setters for every field.
- **Skipping validation in constructors**: Allowing `BankAccount("X", -500)` leaves the object in an illegal state from birth.

## Interview questions

1. **What is the difference between a class and an object?**  
   A class is a logical blueprint describing attributes and methods, taking no per-instance data memory on its own. An object is a concrete runtime instance of that class allocated in memory with its own state.

2. **How does encapsulation differ from abstraction?**  
   Encapsulation is about wrapping data and methods together and hiding internal implementation details (how state is protected). Abstraction focuses on exposing only essential behavior to the user while hiding complexity (what an object does).

3. **Why is it better to use methods or properties instead of public fields?**  
   Methods and properties let you enforce validation rules, trigger side effects, or change internal storage later without breaking external callers.

4. **What is the difference between a class variable and an instance variable?**  
   A class variable is shared across all instances of the class, whereas an instance variable belongs to a single object and has an independent value per instance.

5. **Does Python have true `private` variables like Java or C++?**  
   No. Python relies on `_name` by convention and `__name` for name mangling (`_ClassName__name`) to avoid accidental name clashes, rather than strict compiler-enforced access denial.

6. **What is a copy constructor / shallow vs. deep copy issue in OOP?**  
   A shallow copy duplicates the outer object while sharing nested mutable references, so modifying a nested list in the copy affects the original; a deep copy recursively duplicates nested objects too.

## References

- [Python Tutorial — Classes](https://docs.python.org/3/tutorial/classes.html)
- [Python Built-in Functions — property](https://docs.python.org/3/library/functions.html#property)
