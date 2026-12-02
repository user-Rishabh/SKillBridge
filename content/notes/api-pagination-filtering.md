---
topic_id: api-pagination-filtering
skill: REST APIs
title: Pagination, Filtering & CORS
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS
  - https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams
---

## Overview

Returning 50,000 database rows from `GET /items` crashes browsers and stalls servers. Production APIs use **pagination, filtering, and sorting** via query parameters—and when a frontend on `app.example.com` calls an API on `api.example.com`, browsers enforce **CORS (Cross-Origin Resource Sharing)**. Both topics appear regularly in web and full-stack placement interviews.

## Key concepts

- **Offset vs. Cursor Pagination**:
  - **Offset Pagination** (`?page=2&limit=20` or `OFFSET 20 LIMIT 20`): Simple and supports jumping to page 5, but gets **slow on deep pages** (DB scans and discards `N` skipped rows) and can **duplicate/skip items** when new rows are inserted mid-scroll.
  - **Cursor (Keyset) Pagination** (`?after_id=100&limit=20` / `WHERE id > 100 LIMIT 20`): Uses an indexed cursor (`created_at`, `id`) for constant `O(log n)` speed at any depth and no duplicate items during infinite scroll.
- **Filtering & Sorting**: Pass clean query parameters (`?status=active&sort=-created_at`) and **always whitelist allowed sort columns** on the server to prevent SQL injection.
- **CORS (Cross-Origin Resource Sharing)**: A **browser security policy** (Same-Origin Policy) that blocks JavaScript on Origin A from reading responses from Origin B (`scheme + host + port` must match) unless Origin B sends `Access-Control-Allow-Origin`.
- **Preflight (`OPTIONS`) Request**: For non-simple requests (e.g., `Content-Type: application/json`, `Authorization` header, or `PUT`/`DELETE`), the browser automatically sends an `OPTIONS` preflight first to ask the server which origins, methods, and headers are allowed.

| Pagination Type | Pros | Cons | Best For |
| --- | --- | --- | --- |
| Offset (`page`, `limit`) | Easy UI page numbers (`1, 2, 3`) | Slow on large offsets; shifts on live inserts | Admin tables, search pages |
| Cursor (`after`, `limit`) | Fast `O(log n)` via index; stable feed | Cannot jump directly to "Page 47" | Infinite scroll, feeds, logs |

## Examples

### 1. Comparing offset vs. cursor pagination on sorted items

```python
items = [{"id": i, "title": f"Topic {i}"} for i in range(1, 8)]

def paginate_offset(rows, page, limit):
    start = (page - 1) * limit
    return rows[start : start + limit]

def paginate_cursor(rows, after_id, limit):
    filtered = [r for r in rows if r["id"] > after_id]
    page_items = filtered[:limit]
    next_cursor = page_items[-1]["id"] if len(filtered) > limit else None
    return page_items, next_cursor

print("Offset p2:", [x["id"] for x in paginate_offset(items, page=2, limit=3)])
batch, nxt = paginate_cursor(items, after_id=3, limit=3)
print("Cursor >3:", [x["id"] for x in batch], "| next_cursor:", nxt)
# Expected output:
# Offset p2: [4, 5, 6]
# Cursor >3: [4, 5, 6] | next_cursor: 6
```

## Common mistakes

- **Passing user-supplied `sort` query params straight into `ORDER BY ${sort}`**: Opens a SQL injection hole; map allowed sort keys through an explicit allowlist dictionary.
- **Setting `Access-Control-Allow-Origin: *` together with `Access-Control-Allow-Credentials: true`**: Browsers forbid wildcard `*` when cookies/credentials are sent; echo a specific trusted origin instead.
- **Thinking CORS protects your API from `curl` or Postman**: CORS is enforced **only by web browsers** to protect users; server-side authentication (`Authorization`) is still required to protect endpoints.
- **Not capping `limit` on paginated endpoints**: A client passing `?limit=1000000` can still cause an out-of-memory crash; clamp `limit = min(max(1, req_limit), 100)`.

## Interview questions

1. **Why is cursor-based pagination preferred over offset pagination for large feeds?**  
   `OFFSET N` forces the database to scan and discard `N` rows (slow on deep pages) and can show duplicate rows if new items are inserted while the user scrolls. Cursor pagination (`WHERE id < last_id LIMIT 20`) jumps straight to the position using an index.

2. **What is an "Origin" in CORS, and what triggers a CORS error?**  
   An origin is the combination of `(protocol, domain, port)`—for example `https://app.com:443`. Changing any one of the three (even `http` vs `https` or port `3000` vs `5000`) makes it cross-origin, and the browser blocks JS from reading the response unless `Access-Control-Allow-Origin` permits it.

3. **What is a CORS preflight request?**  
   An automatic `OPTIONS` request sent by the browser before non-simple requests (like `POST` with `application/json` or `Authorization` headers) to check `Access-Control-Allow-Methods` and `Access-Control-Allow-Headers` on the server.

4. **Does CORS stop someone from calling your API via `curl` or Python?**  
   No. CORS is a browser-enforced policy; non-browser HTTP clients ignore CORS headers completely, so authentication and authorization must still be enforced on the server.

5. **How do you safely support dynamic sorting in a REST endpoint?**  
   Accept a short key like `?sort=created_desc` and look it up in a server-side allowlist mapping (`{"created_desc": "created_at DESC"}`), rejecting unknown keys with `400 Bad Request`.

## References

- [MDN Web Docs — Cross-Origin Resource Sharing (CORS)](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)
- [MDN Web Docs — URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)
