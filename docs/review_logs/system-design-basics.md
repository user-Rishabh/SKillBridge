# Review Log — System Design Basics

Reviewed all 4 newly authored notes in `/content/notes/sd-*.md` for technical accuracy, runnable code, and interview Q&As:

- `sd-client-server-scaling.md`: Verified `route_round_robin` (`{'S1': 3, 'S2': 2, 'S3': 2}`), `route_least_connections` (`['S2', 'S2', 'S2']`), and `healthy_pool` (`['app-1', 'app-3']`).
- `sd-caching-cdn.md`: Verified `SimpleTTLCache` expiry (`Asha` at `t=10`, `None` at `t=70`) and `get_product` (`MISS`, `HIT`).
- `sd-sql-vs-nosql.md`: Verified SQLite `:memory:` `orders` + `order_items` join and Python document example (`2`).
- `sd-rate-limiting-queues.md`: Verified `TokenBucket` (`[True, True, False, True]`) and `process_jobs` DLQ simulation (`['email-1']`, `['email-2']`).
