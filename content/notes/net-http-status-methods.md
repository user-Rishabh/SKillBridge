---
topic_id: net-http-status-methods
skill: Computer Networks (HTTP/TCP)
title: HTTP Methods, Headers & Status Codes
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
---

## Overview

Every web backend and REST API communicates using **HTTP methods**, **headers**, and **status codes**. In placement interviews, you are expected to know **safe vs. idempotent** methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), key headers (`Content-Type`, `Authorization`, `Cache-Control`), and the exact meaning of common `2xx`, `3xx`, `4xx`, and `5xx` status codes.

## Key concepts

- **Safe vs. Idempotent Methods**:
  - **Safe**: Does not modify server state (`GET`, `HEAD`).
  - **Idempotent**: Calling the same request once or 10 times leaves the server in the **exact same state** (`GET`, `PUT`, `DELETE`). **`POST` is neither safe nor idempotent**—calling `POST /orders` twice can create two orders.
- **PUT vs. PATCH**: `PUT` replaces the **entire** resource representation; `PATCH` applies a **partial** update to specific fields.
- **Important HTTP Headers**:
  - `Content-Type`: Format of the body (e.g., `application/json`).
  - `Authorization`: Carries credentials such as `Bearer <jwt_token>`.
  - `Cache-Control`: Caching directives (`no-store`, `max-age=3600`).
- **Status Code Families**:
  - **`2xx` (Success)**: `200 OK`, `201 Created`, `204 No Content`.
  - **`3xx` (Redirection)**: `301 Moved Permanently`, `302 Found`, `304 Not Modified`.
  - **`4xx` (Client Error)**: `400 Bad Request`, `401 Unauthorized` (unauthenticated), `403 Forbidden` (authenticated but not allowed), `404 Not Found`, `409 Conflict`, `429 Too Many Requests`.
  - **`5xx` (Server Error)**: `500 Internal Server Error`, `502 Bad Gateway`, `503 Service Unavailable`, `504 Gateway Timeout`.

| Method | Safe? | Idempotent? | Typical Success Code |
| --- | --- | --- | --- |
| `GET` | Yes | Yes | `200 OK` |
| `POST` | No | No | `201 Created` |
| `PUT` | No | Yes | `200 OK` or `204 No Content` |
| `PATCH` | No | Not always | `200 OK` |
| `DELETE` | No | Yes | `200 OK` or `204 No Content` |

## Examples

### 1. Mapping API outcomes to accurate HTTP status codes

```python
def handle_request(authenticated, authorized, resource_exists, valid_body):
    if not authenticated:
        return 401, "Authentication required"
    if not authorized:
        return 403, "Forbidden"
    if not valid_body:
        return 400, "Invalid request payload"
    if not resource_exists:
        return 404, "Resource not found"
    return 200, "OK"

print("Unauth:", handle_request(False, False, True, True))
print("No perm:", handle_request(True, False, True, True))
print("Valid:", handle_request(True, True, True, True))
# Expected output:
# Unauth: (401, 'Authentication required')
# No perm: (403, 'Forbidden')
# Valid: (200, 'OK')
```

### 2. Demonstrating idempotency of `PUT` vs. non-idempotency of `POST`

```python
items_put = {}
items_post = []

def do_put(key, val):
    items_put[key] = val

def do_post(val):
    items_post.append(val)

for _ in range(3):
    do_put("u1", "Asha")
    do_post("Asha")

print("After 3 PUTs :", len(items_put), "| After 3 POSTs:", len(items_post))
# Expected output: After 3 PUTs : 1 | After 3 POSTs: 3
```

## Common mistakes

- **Confusing `401 Unauthorized` with `403 Forbidden`**: `401` means *"Who are you?"* (missing or invalid login token); `403` means *"I know who you are, and you do not have permission."*
- **Returning `200 OK` with `{ "error": "..." }` inside JSON**: Breaks HTTP clients, caches, and monitoring tools; use proper `4xx`/`5xx` status codes.
- **Using `GET` for state-changing actions like `/delete-account?id=5`**: Browser pre-fetching or link crawlers can accidentally trigger `GET` URLs; always use `POST` or `DELETE`.
- **Mixing up `502`, `503`, and `504`**: `502` means an upstream server returned an invalid response to a gateway/proxy, `503` means the server is overloaded/down for maintenance, and `504` means the upstream timed out.

## Interview questions

1. **What is the difference between `401` and `403` status codes?**  
   `401 Unauthorized` indicates missing or invalid authentication credentials. `403 Forbidden` indicates the user is authenticated, but lacks permission to access the requested resource.

2. **What does idempotency mean in HTTP, and which methods are idempotent?**  
   An idempotent request produces the same server state whether executed once or multiple times. `GET`, `HEAD`, `PUT`, and `DELETE` are idempotent; `POST` is not.

3. **How do `PUT` and `PATCH` differ?**  
   `PUT` replaces the entire target resource with the request payload, whereas `PATCH` applies partial modifications to only the specified fields.

4. **When would you return `201 Created` vs. `204 No Content`?**  
   Return `201 Created` (ideally with a `Location` header) after `POST` creates a new resource. Return `204 No Content` after a successful `DELETE` or update when no response body is needed.

5. **What is the difference between `Content-Type` and `Accept` headers?**  
   `Content-Type` tells the receiver the media type of the request/response **body being sent**, whereas `Accept` tells the server which response formats the client can understand (content negotiation).

## References

- [MDN Web Docs — HTTP Request Methods](https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods)
- [MDN Web Docs — HTTP Response Status Codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status)
