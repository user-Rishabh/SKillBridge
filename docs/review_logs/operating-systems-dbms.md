# Review Log — Operating Systems & DBMS

Reviewed all 5 newly authored notes (`os-*` and `dbms-concurrency-locking.md`) for technical accuracy, runnable Python/SQLite code, and interview Q&As:

- `os-processes-threads.md`: Verified `threading.Lock` shared-log example and `os.getpid()` snippet; process vs. thread shared/private memory breakdown is accurate.
- `os-cpu-scheduling.md`: Verified `fcfs_metrics` (`Avg TAT: 6.67`, `Avg WT: 3.33`) and `round_robin` (`{'P2': 7, 'P1': 8}`).
- `os-deadlocks-synchronization.md`: Verified `Lock` counter (`20000`) and global lock-ordering `safe_transfer`; Coffman conditions and mutex vs. semaphore Q&A are accurate.
- `os-virtual-memory-paging.md`: Verified `fifo_faults` (`9`), `lru_faults` (`10`), and `effective_access_time` (`112.0 ns`).
- `dbms-concurrency-locking.md`: Verified SQLite `:memory:` setup + atomic transaction update; marked PostgreSQL `SELECT ... FOR UPDATE` example with `<!-- norun -->`.
