---
topic_id: os-cpu-scheduling
skill: Operating Systems & DBMS
title: CPU Scheduling Algorithms
reference_links:
  - https://docs.python.org/3/library/collections.html#collections.deque
  - https://docs.python.org/3/library/heapq.html
---

## Overview

When dozens of processes sit in the **Ready** queue, the OS CPU scheduler decides who runs next and for how long. Placement interviews regularly ask you to compare **FCFS, SJF, Priority, and Round Robin**, compute **Turnaround Time** and **Waiting Time** from a small table, and explain **starvation** and **aging**.

## Key concepts

- **Preemptive vs. Non-Preemptive**: In **non-preemptive** scheduling, a running process keeps the CPU until it finishes or blocks on I/O. In **preemptive** scheduling, the OS can pause a running process mid-way (e.g., when a higher-priority task arrives or a time quantum expires).
- **Key Metrics**:
  - **Completion Time (`CT`)**: Time when the process finishes.
  - **Turnaround Time (`TAT`)**: `CT - Arrival Time` (total time spent in the system).
  - **Waiting Time (`WT`)**: `TAT - Burst Time` (time spent waiting in the ready queue).
  - **Response Time**: Time from arrival until the process gets the CPU for the **first** time.
- **Core Algorithms**:
  - **FCFS (First-Come, First-Served)**: Non-preemptive; simple FIFO queue, but suffers from the **Convoy Effect** when a long CPU job blocks short jobs behind it.
  - **SJF / SRTF (Shortest Job First / Shortest Remaining Time First)**: Minimizes average waiting time, but can **starve** long jobs and requires knowing burst lengths in advance.
  - **Round Robin (RR)**: Preemptive with a fixed **time quantum (`q`)**; fair and gives good response time for interactive systems.
  - **Priority Scheduling + Aging**: Runs highest-priority ready jobs first; **aging** gradually increases the priority of waiting jobs so low-priority jobs never starve.

| Algorithm | Preemptive? | Starvation? | Main Tradeoff |
| --- | --- | --- | --- |
| FCFS | No | No | Convoy effect hurts short jobs |
| SJF | No (SRTF is Yes) | Yes (long jobs) | Optimal avg wait, hard to predict bursts |
| Round Robin | Yes (time quantum) | No | Too small `q` -> high context switch overhead |
| Priority | Optional | Yes (needs aging) | Critical tasks run first |

## Examples

### 1. Computing Average Waiting Time & Turnaround Time for FCFS

```python
def fcfs_metrics(jobs):
    # jobs: list of (pid, arrival_time, burst_time)
    jobs = sorted(jobs, key=lambda j: j[1])
    time = 0
    total_tat = 0
    total_wt = 0
    for pid, at, bt in jobs:
        if time < at:
            time = at
        ct = time + bt
        tat = ct - at
        wt = tat - bt
        total_tat += tat
        total_wt += wt
        time = ct
    n = len(jobs)
    return round(total_tat / n, 2), round(total_wt / n, 2)

avg_tat, avg_wt = fcfs_metrics([("P1", 0, 5), ("P2", 1, 3), ("P3", 2, 2)])
print("FCFS Avg TAT:", avg_tat, "| Avg WT:", avg_wt)
# Expected output: FCFS Avg TAT: 6.67 | Avg WT: 3.33
```

### 2. Simulating Round Robin with a `deque`

```python
from collections import deque

def round_robin(bursts, quantum):
    # bursts: list of (pid, burst_time), all arriving at t=0
    q = deque([[pid, bt] for pid, bt in bursts])
    time = 0
    completion = {}
    while q:
        pid, rem = q.popleft()
        step = min(rem, quantum)
        time += step
        rem -= step
        if rem > 0:
            q.append([pid, rem])
        else:
            completion[pid] = time
    return completion

print("RR completion (q=2):", round_robin([("P1", 5), ("P2", 3)], 2))
# Expected output: RR completion (q=2): {'P2': 7, 'P1': 8}
```

## Common mistakes

- **Forgetting idle CPU gaps when `time < arrival_time`**: If the CPU becomes free at `t = 4` and the next job arrives at `t = 7`, set `time = 7` before computing completion time.
- **Confusing Turnaround Time with Waiting Time**: `TAT = CT - AT`, while `WT = TAT - Burst`. Waiting time never includes the job's own CPU burst.
- **Choosing a tiny Round Robin quantum**: Setting `q` smaller than or near the context-switch time wastes CPU cycles switching instead of doing useful work; setting `q` huge turns Round Robin into FCFS.
- **Ignoring aging in Priority Scheduling**: Always mention **aging** when asked how to prevent starvation.

## Interview questions

1. **What is the Convoy Effect in FCFS scheduling?**  
   When one CPU-heavy process holds the processor for a long time, all shorter I/O-bound processes pile up behind it in the ready queue, increasing average waiting time.

2. **Which scheduling algorithm gives the minimum average waiting time?**  
   Shortest Job First (SJF) for non-preemptive scheduling, and Shortest Remaining Time First (SRTF) for preemptive scheduling.

3. **How does Round Robin behave if the time quantum is very large vs. very small?**  
   If the quantum is very large, every job finishes in one slice and Round Robin degenerates into FCFS. If it is very small, frequent context switches hurt throughput.

4. **What is starvation, and how do you prevent it?**  
   Starvation occurs when a low-priority or long-burst process waits indefinitely because higher-priority or shorter jobs keep arriving. **Aging** prevents it by gradually boosting the priority of waiting processes over time.

5. **What is the difference between a long-term, medium-term, and short-term scheduler?**  
   The long-term scheduler admits jobs into memory (controls degree of multiprogramming), the medium-term scheduler swaps processes out/in of RAM, and the short-term scheduler picks which ready process gets the CPU next.

## References

- [Python Standard Library — collections.deque](https://docs.python.org/3/library/collections.html#collections.deque)
- [Python Standard Library — heapq](https://docs.python.org/3/library/heapq.html)
