---
topic_id: api-rest-resources
skill: REST APIs
title: Resource Naming & CRUD Endpoints
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods
  - https://developer.mozilla.org/en-US/docs/Glossary/REST
---

## Overview

REST (Representational State Transfer) is the standard architectural style for web APIs. In backend and full-stack placement interviews, you are routinely asked to design clean CRUD endpoints for a domain like an e-commerce store or college portal—knowing **plural noun URLs**, **HTTP method mapping**, **statelessness**, and **nested resources** shows immediately that you can build maintainable APIs.

## Key concepts

- **Resources as Plural Nouns**: URLs identify *nouns* (resources), while HTTP methods express *verbs* (actions). Prefer `GET /api/orders/42` over `GET /api/getOrder?id=42`.
- **Standard CRUD Mapping**:
  - `GET /resources`: List items (200 OK).
  - `GET /resources/:id`: Fetch one item (200 OK or 404 Not Found).
  - `POST /resources`: Create a new item (201 Created).
  - `PUT /resources/:id`: Replace an item completely (200 OK).
  - `PATCH /resources/:id`: Update specific fields (200 OK).
  - `DELETE /resources/:id`: Remove an item (204 No Content or 200 OK).
- **Statelessness**: Each HTTP request carries all context needed to process it (such as an `Authorization` token); the server does not rely on hidden in-memory conversation state between requests.
- **API Versioning**: Prefixing routes (`/api/v1/users`) lets you introduce breaking schema changes in `/api/v2/` without breaking older mobile or web clients.

| Action | Anti-Pattern URL | Clean REST Endpoint |
| --- | --- | --- |
| List users | `GET /getAllUsers` | `GET /users` |
| Create order | `POST /createOrder` | `POST /orders` |
| Delete item | `GET /deleteItem?id=9` | `DELETE /items/9` |
| User's orders | `GET /getUserOrders?uid=5` | `GET /users/5/orders` |

## Examples

### 1. Clean CRUD router dispatch in Python

```python
class UsersRouter:
    def __init__(self):
        self.users = {}
        self.next_id = 1

    def handle(self, method, path, body=None):
        parts = [p for p in path.strip("/").split("/") if p]
        if parts == ["users"] and method == "GET":
            return 200, list(self.users.values())
        if parts == ["users"] and method == "POST":
            uid = self.next_id
            self.next_id += 1
            self.users[uid] = {"id": uid, "name": body["name"]}
            return 201, self.users[uid]
        if len(parts) == 2 and parts[0] == "users" and parts[1].isdigit():
            uid = int(parts[1])
            if uid not in self.users:
                return 404, {"error": "User not found"}
            if method == "GET":
                return 200, self.users[uid]
            if method == "DELETE":
                del self.users[uid]
                return 204, None
        return 405, {"error": "Method or route not allowed"}

router = UsersRouter()
print("Create:", router.handle("POST", "/users", {"name": "Asha"}))
print("Fetch :", router.handle("GET", "/users/1"))
print("Delete:", router.handle("DELETE", "/users/1"))
# Expected output:
# Create: (201, {'id': 1, 'name': 'Asha'})
# Fetch : (200, {'id': 1, 'name': 'Asha'})
# Delete: (204, None)
```

## Common mistakes

- **Putting verbs in URLs (`/api/createUser`, `/api/deleteOrder`)**: Duplicates the HTTP method and creates inconsistent endpoints across teams.
- **Deeply nested URLs (`/orgs/1/teams/2/projects/3/tasks/4/comments/5`)**: Hard to read and fragile; keep nesting to 1–2 levels and use top-level endpoints like `/tasks/4/comments` or query filters (`/comments?task_id=4`).
- **Using `GET` to mutate data**: Violates HTTP safety and can be triggered unintentionally by browser link prefetching or caches.
- **Returning `200 OK` on `POST` creation without the created ID**: Returning `201 Created` with the created record (and `Location` header) lets clients link or navigate immediately.

## Interview questions

1. **What makes an API "RESTful"?**  
   A client-server, stateless architecture with uniform resource-based URLs (nouns), standard HTTP methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), proper status codes, and cacheable representations like JSON.

2. **Why should REST endpoints use plural nouns instead of verbs?**  
   HTTP methods (`GET`, `POST`, `PUT`, `DELETE`) already express the action; using plural nouns (`/orders`, `/orders/42`) keeps URLs uniform and predictable.

3. **When should you use `PUT` vs. `PATCH`?**  
   Use `PUT` to replace the entire resource (missing fields are reset/omitted), and `PATCH` to update only a subset of fields (e.g., changing just `status`).

4. **Why is statelessness important in REST APIs?**  
   Because any backend server behind a load balancer can handle any request independently, making horizontal scaling and failover straightforward.

5. **How do you handle breaking changes in a public REST API?**  
   Version the API (e.g., `/api/v1/...` -> `/api/v2/...`), keep `v1` running during a deprecation window with sunset headers, and migrate clients gradually.

## References

- [MDN Web Docs — HTTP Request Methods](https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods)
- [MDN Web Docs Glossary — REST](https://developer.mozilla.org/en-US/docs/Glossary/REST)
