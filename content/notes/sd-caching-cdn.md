---
topic_id: sd-caching-cdn
skill: System Design Basics
title: Caching (Redis) & CDNs
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching
  - https://docs.python.org/3/library/collections.html#collections.OrderedDict
---

## Overview

Reading from RAM takes nanoseconds, whereas querying a disk-backed database or crossing continents over the internet takes tens to hundreds of milliseconds. **Caching** (using an in-memory store like **Redis**) and **CDNs (Content Delivery Networks)** are the fastest ways to cut latency and protect databases from traffic spikes. Interviewers frequently test **Cache-Aside**, **eviction policies (LRU)**, **TTL**, and **cache invalidation pitfalls**.

## Key concepts

- **Cache-Aside (Lazy Loading)**: The most common pattern:
  1. App checks Redis for `key`.
  2. **Cache Hit**: Return cached value immediately.
  3. **Cache Miss**: Query the database, write the result into Redis with a **TTL (Time-To-Live)**, and return it.
- **Write-Through vs. Write-Back**:
  - **Write-Through**: App writes to cache and DB synchronously together (consistent, slightly higher write latency).
  - **Write-Back (Write-Behind)**: App writes to cache immediately and flushes to DB asynchronously (fast writes, risks data loss if cache crashes before flush).
- **Eviction Policies**: When cache RAM is full, **LRU (Least Recently Used)** evicts the item not accessed for the longest time; **LFU** evicts the least frequently accessed item.
- **CDN (Content Delivery Network)**: A globally distributed network of edge servers that caches static assets (images, JS/CSS bundles, videos) close to users, reducing round-trip time and origin server load.

| Cache Term | Meaning | Why It Matters |
| --- | --- | --- |
| TTL | Expiry duration on a cached key | Bounds how long stale data can survive |
| Cache Hit Ratio | `hits / (hits + misses)` | Measures cache effectiveness |
| Cache Stampede | Many requests miss an expired hot key at once | Can overwhelm the DB without locking/jitter |
| CDN Edge | PoP server geographically near the user | Cuts static asset latency dramatically |

## Examples

### 1. Cache-Aside with an LRU cache and TTL

```python
from collections import OrderedDict

class SimpleTTLCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.store = OrderedDict()  # key -> (value, expires_at)

    def get(self, key, now):
        if key not in self.store:
            return None
        val, exp = self.store[key]
        if now >= exp:
            del self.store[key]
            return None
        self.store.move_to_end(key)
        return val

    def put(self, key, val, now, ttl):
        if key in self.store:
            self.store.move_to_end(key)
        elif len(self.store) >= self.capacity:
            self.store.popitem(last=False)
        self.store[key] = (val, now + ttl)

cache = SimpleTTLCache(2)
cache.put("user:1", "Asha", now=0, ttl=60)
print("At t=10:", cache.get("user:1", now=10))
print("At t=70:", cache.get("user:1", now=70))
# Expected output:
# At t=10: Asha
# At t=70: None
```

### 2. Simulating Cache-Aside DB fallback

```python
db = {"prod:42": {"name": "Keyboard", "price": 1200}}
redis_sim = {}

def get_product(pid):
    if pid in redis_sim:
        return "HIT", redis_sim[pid]
    row = db.get(pid)
    if row:
        redis_sim[pid] = row
    return "MISS", row

print("First call :", get_product("prod:42"))
print("Second call:", get_product("prod:42"))
# Expected output:
# First call : ('MISS', {'name': 'Keyboard', 'price': 1200})
# Second call: ('HIT', {'name': 'Keyboard', 'price': 1200})
```

## Common mistakes

- **Caching without a TTL**: Keys stay in memory forever until evicted, serving stale data indefinitely if an update misses invalidation.
- **Caching user-specific private pages on a public CDN**: Causes one user's private dashboard to be served to another user; use `Cache-Control: private, no-store` for sensitive responses.
- **Ignoring Cache Penetration**: Repeated requests for non-existent IDs (`id = -999`) miss the cache every time and hit the DB; cache short-lived negative placeholders or use a Bloom filter.
- **Using Redis as a primary durable database without persistence**: In-memory caches prioritize speed; understand that data can be evicted under memory pressure.

## Interview questions

1. **Walk through how the Cache-Aside pattern works on a read and on a write.**  
   On a read, the app checks the cache first; on a miss, it reads from the DB, stores the result in the cache with a TTL, and returns it. On a write, the app updates the DB and deletes (invalidates) the cached key so the next read fetches fresh data.

2. **Why is deleting a cache key on update usually safer than updating the cache value directly?**  
   If two concurrent updates happen out of order, updating the cache directly can leave the older write stuck in cache. Deleting the key forces the next read to reload the latest committed DB value.

3. **What is a Cache Stampede (Thundering Herd) and how do you prevent it?**  
   When a popular key expires, thousands of concurrent requests miss the cache simultaneously and hit the database. Prevent it with per-key mutex/request coalescing, slight random jitter on TTLs, or background refresh before expiry.

4. **How does a CDN work, and what should you NOT put on a CDN?**  
   A CDN caches static or public cacheable responses at edge locations near users and invalidates via `Cache-Control` headers or versioned filenames (`app.a1b2c3.js`). Never cache unencrypted private user-specific API responses on a shared CDN.

5. **When would you use LRU vs. LFU eviction?**  
   LRU works well when recently accessed items stay popular for a while (news feeds, sessions). LFU works better when certain items remain consistently hot over long periods (top 1% product pages).

## References

- [MDN Web Docs — HTTP Caching](https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching)
- [Python Standard Library — collections.OrderedDict](https://docs.python.org/3/library/collections.html#collections.OrderedDict)
