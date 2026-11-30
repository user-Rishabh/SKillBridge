---
topic_id: os-virtual-memory-paging
skill: Operating Systems & DBMS
title: Virtual Memory, Paging & Thrashing
reference_links:
  - https://docs.python.org/3/library/mmap.html
  - https://docs.python.org/3/library/functools.html#functools.lru_cache
---

## Overview

Virtual memory gives every running process the illusion of having its own large, contiguous private memory—even when physical RAM is smaller or shared among dozens of apps. Placement interviewers test **paging**, **page faults**, **TLB (Translation Lookaside Buffer)**, **page replacement policies (FIFO, LRU)**, and **thrashing** because they explain why real programs suddenly slow down under memory pressure.

## Key concepts

- **Virtual vs. Physical Address**: Programs use **virtual addresses**; the **MMU (Memory Management Unit)** translates them at runtime into **physical RAM frames** using the process's **page table**.
- **Paging & Pages/Frames**: Virtual memory is split into fixed-size **pages** (commonly 4 KB), and physical RAM is split into same-sized **frames**. Because any page can map to any free frame, paging eliminates **external fragmentation**.
- **TLB (Translation Lookaside Buffer)**: A tiny, ultra-fast hardware cache inside the CPU storing recent `virtual page -> physical frame` translations so most lookups avoid reading the page table in RAM.
- **Page Fault**: Occurs when a process accesses a virtual page not currently loaded in RAM. The OS pauses the process, loads the page from disk/swap into a free frame (evicting another page if RAM is full), updates the page table, and retries the instruction.
- **Page Replacement Algorithms**:
  - **FIFO**: Evicts the oldest loaded page; simple, but suffers from **Belady's Anomaly** (more frames can paradoxically cause more page faults).
  - **LRU (Least Recently Used)**: Evicts the page unused for the longest time; approximates Optimal well and never suffers from Belady's Anomaly.
- **Thrashing**: When the sum of active **working sets** exceeds physical RAM, the system spends more time swapping pages to/from disk than executing instructions, causing CPU utilization to collapse.

| Term | Meaning | Key Interview Point |
| --- | --- | --- |
| Page | Fixed-size block of virtual memory | Eliminates external fragmentation |
| Page Fault | Accessed page is not in RAM | Handled by OS; orders of magnitude slower than RAM |
| TLB | Hardware cache for page table entries | High TLB hit rate keeps memory access fast |
| Thrashing | Constant page swapping | Fix by reducing multiprogramming or adding RAM |

## Examples

### 1. Simulating FIFO vs. LRU page faults

```python
from collections import deque, OrderedDict

def fifo_faults(pages, capacity):
    frames = set()
    order = deque()
    faults = 0
    for p in pages:
        if p not in frames:
            faults += 1
            if len(frames) == capacity:
                evict = order.popleft()
                frames.remove(evict)
            frames.add(p)
            order.append(p)
    return faults

def lru_faults(pages, capacity):
    cache = OrderedDict()
    faults = 0
    for p in pages:
        if p in cache:
            cache.move_to_end(p)
        else:
            faults += 1
            if len(cache) == capacity:
                cache.popitem(last=False)
            cache[p] = True
    return faults

seq = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
print("FIFO faults (3 frames):", fifo_faults(seq, 3))
print("LRU faults  (3 frames):", lru_faults(seq, 3))
# Expected output:
# FIFO faults (3 frames): 9
# LRU faults  (3 frames): 10
```

### 2. Calculating effective memory access time (EMAT)

```python
def effective_access_time(tlb_hit_rate, tlb_ns, ram_ns):
    # Hit: TLB + RAM; Miss: TLB + page table in RAM + data in RAM
    hit_cost = tlb_ns + ram_ns
    miss_cost = tlb_ns + 2 * ram_ns
    return round(tlb_hit_rate * hit_cost + (1 - tlb_hit_rate) * miss_cost, 2)

print("EMAT (98% hit):", effective_access_time(0.98, 10, 100), "ns")
# Expected output: EMAT (98% hit): 112.0 ns
```

## Common mistakes

- **Confusing internal and external fragmentation**: Paging eliminates **external** fragmentation (gaps between variable-sized segments), though the last page of a process can still have **internal** fragmentation (unused bytes inside a fixed 4 KB page).
- **Thinking a page fault is a program crash**: A **page fault** is a normal OS event to load a page from disk (demand paging). An invalid memory access outside allowed virtual memory is a **segmentation fault** (crash).
- **Assuming FIFO always beats or equals LRU**: Notice in the example above (`[1,2,3,4,1,2,5,1,2,3,4,5]` with 3 frames), specific reference strings can favor FIFO or LRU, while Belady's Anomaly only affects FIFO/random, not stack-based policies like LRU.
- **Ignoring the working-set model when explaining thrashing**: Thrashing isn't fixed by faster CPU scheduling—it is a RAM/working-set deficit.

## Interview questions

1. **What happens step-by-step when a page fault occurs?**  
   The MMU traps to the OS, the OS verifies the virtual address is valid, finds a free RAM frame (or evicts a victim page), reads the needed page from disk into that frame, updates the page table, and restarts the faulting instruction.

2. **What is Belady's Anomaly?**  
   In FIFO page replacement, increasing the number of allocated physical frames can unexpectedly *increase* the number of page faults for certain access patterns. Stack algorithms like LRU are immune to it.

3. **How does the TLB speed up address translation?**  
   Without a TLB, every memory read needs two RAM accesses (one for the page table entry, one for the data). The TLB caches recent translations on-chip so most lookups pay only a few nanoseconds.

4. **What is the difference between paging and segmentation?**  
   Paging divides memory into equal fixed-size blocks (hardware/OS view, no external fragmentation), whereas segmentation divides memory into variable-sized logical units like code, stack, and heap (programmer view, can suffer external fragmentation).

5. **How can an operating system recover from thrashing?**  
   By suspending/swapping out some processes (reducing the degree of multiprogramming) so the remaining active processes fit their working sets in RAM.

## References

- [Python Standard Library — mmap (Memory-mapped file support)](https://docs.python.org/3/library/mmap.html)
- [Python Standard Library — functools.lru_cache](https://docs.python.org/3/library/functools.html#functools.lru_cache)
