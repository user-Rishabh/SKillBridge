---
topic_id: os-processes-threads
skill: Operating Systems & DBMS
title: Processes, Threads & Context Switching
reference_links:
  - https://docs.python.org/3/library/threading.html
  - https://docs.python.org/3/library/multiprocessing.html
---

## Overview

Processes and threads form the foundation of how an operating system runs multiple programs and handles concurrent requests at the same time. In TCS, Infosys, and product-company interviews, this topic appears in almost every OS round: you are expected to explain **what a process and a thread share**, **what they keep private**, **why context switching has overhead**, and **when to use threads vs. processes**.

## Key concepts

- **Process**: An independent program in execution with its own **virtual address space** (code, data, heap, stack), file descriptors, and Process Control Block (PCB). Processes are isolated from one another; crashing one does not directly corrupt another's memory.
- **Thread**: The smallest unit of CPU scheduling inside a process. Multiple threads in the same process **share** code, global/heap memory, and open files, while each thread keeps its own **program counter (PC), CPU registers, and call stack**.
- **Process States**: A process moves through `New -> Ready -> Running -> Waiting (Blocked) -> Terminated` as the OS scheduler allocates CPU time and waits for I/O.
- **Context Switch**: Saving the CPU state (registers, PC, stack pointer) of the currently running task and loading the saved state of the next task. Switching between **processes** is heavier because it also switches the memory map (page table / TLB flush), whereas switching between **threads** of the same process keeps the same address space.
- **IPC (Inter-Process Communication)**: Because processes have separate memory, they communicate via pipes, sockets, message queues, or shared memory; threads communicate directly through shared heap variables (protected with locks).

| Aspect | Process | Thread |
| --- | --- | --- |
| Memory space | Separate virtual address space | Shares heap & globals with sibling threads |
| Private state | Entire address space + PCB | Registers, Program Counter, Stack |
| Creation / switch cost | Higher (memory map switch) | Lower (same address space) |
| Isolation | High (crash stays contained) | Low (one bad pointer affects all threads) |

## Examples

### 1. Comparing shared state in threads vs. isolated state in processes

Threads inside one process share the same list object in memory, whereas a spawned process gets its own separate copy of memory.

```python
import threading

shared_log = []
lock = threading.Lock()

def worker(name):
    with lock:
        shared_log.append(name)

threads = [threading.Thread(target=worker, args=(f"T{i}",)) for i in range(3)]
for t in threads:
    t.start()
for t in threads:
    t.join()

print("Shared log count:", len(shared_log))
# Expected output: Shared log count: 3
```

### 2. Inspecting current process and thread identifiers

```python
import os
import threading

print("PID:", os.getpid(), "| Main thread:", threading.current_thread().name)
# Expected output: PID: <number> | Main thread: MainThread
```

## Common mistakes

- **Claiming threads have separate heaps**: Threads share the heap and global/static variables; only each thread's **stack, registers, and program counter** are private.
- **Assuming adding more threads always makes CPU-bound work faster**: If all CPU cores are already busy, creating hundreds of threads only adds context-switching overhead and slows execution down.
- **Confusing concurrency with parallelism**: **Concurrency** means structuring a program to handle multiple tasks (e.g., overlapping I/O on one core); **parallelism** means literally executing multiple tasks simultaneously on multiple CPU cores.
- **Forgetting synchronization on shared thread data**: Two threads incrementing a shared counter without a lock can lose updates due to race conditions.

## Interview questions

1. **What does a thread share with other threads in the same process, and what is private to each thread?**  
   Threads share the code segment, data/globals, heap, and open file descriptors. Each thread has its own stack, CPU registers, and program counter.

2. **Why is context switching between processes slower than between threads?**  
   Switching processes requires updating memory management structures (changing the page table base register and often invalidating TLB cache entries), whereas threads of the same process share the same address space.

3. **What is stored in a Process Control Block (PCB)?**  
   The OS stores the process ID (PID), current process state, program counter, CPU register snapshot, memory-management info (page tables), and open file descriptors.

4. **What are zombie and orphan processes?**  
   A **zombie** process has finished execution but still has an entry in the process table because its parent hasn't read its exit status (`wait()`). An **orphan** process is a running child whose parent terminated, so it gets adopted by `init`/`PID 1`.

5. **When should you prefer multiprocessing over multithreading?**  
   Use multiprocessing when tasks need strong crash/security isolation or when running CPU-bound work in runtimes with a Global Interpreter Lock (like CPython) to utilize multiple cores.

## References

- [Python Standard Library — threading](https://docs.python.org/3/library/threading.html)
- [Python Standard Library — multiprocessing](https://docs.python.org/3/library/multiprocessing.html)
