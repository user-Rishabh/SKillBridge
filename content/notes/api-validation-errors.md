---
topic_id: api-validation-errors
skill: REST APIs
title: Request Validation & Error Responses
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Status
  - https://docs.python.org/3/library/json.html
---

## Overview

Never trust input coming from a browser, mobile app, or external client. In placement interviews, interviewers look for **defensive API design**: validating types, ranges, and required fields on the server, returning consistent structured JSON errors with accurate `4xx` status codes, and **never leaking internal stack traces or SQL errors** to users.

## Key concepts

- **Client-Side vs. Server-Side Validation**: Client validation improves UX with instant feedback, but **server-side validation is mandatory** because anyone can bypass the UI using `curl` or Postman.
- **Fail Fast at the Boundary**: Validate request headers, path params, query params, and JSON body *before* touching the database or calling paid APIs.
- **Consistent Error Envelope**: Use one predictable JSON shape across all endpoints—such as `{ "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "email": "Invalid format" } } }`—so frontend code can render errors uniformly.
- **Choosing the Right `4xx` Status Code**:
  - `400 Bad Request` / `422 Unprocessable Content`: Malformed JSON or failed field validation.
  - `401 Unauthorized`: Missing or invalid auth token.
  - `403 Forbidden`: Authenticated user lacks permission for this action.
  - `404 Not Found`: Target resource ID does not exist.
  - `409 Conflict`: Duplicate unique email or invalid state transition (e.g., cancelling an already shipped order).

| Failure Case | Status Code | Safe Client Message |
| --- | --- | --- |
| Missing `email` or `age < 0` | `400` / `422` | `"Validation failed"` + field errors |
| Duplicate unique email | `409` | `"An account with this email already exists"` |
| Unhandled DB crash | `500` | `"Internal server error"` (log details server-side) |

## Examples

### 1. Boundary validation returning structured field errors

```python
def validate_signup(payload):
    errors = {}
    if not isinstance(payload, dict):
        return 400, {"error": {"code": "INVALID_JSON", "message": "Body must be a JSON object"}}

    email = str(payload.get("email", "")).strip()
    age = payload.get("age")

    if "@" not in email or "." not in email.split("@")[-1]:
        errors["email"] = "Enter a valid email address"
    if not isinstance(age, int) or not (16 <= age <= 100):
        errors["age"] = "Age must be an integer between 16 and 100"

    if errors:
        return 422, {"error": {"code": "VALIDATION_ERROR", "message": "Invalid input", "fields": errors}}
    return 200, {"ok": True}

print("Bad :", validate_signup({"email": "bad", "age": 12}))
print("Good:", validate_signup({"email": "asha@example.com", "age": 21}))
# Expected output:
# Bad : (422, {'error': {'code': 'VALIDATION_ERROR', 'message': 'Invalid input', 'fields': {'email': 'Enter a valid email address', 'age': 'Age must be an integer between 16 and 100'}}})
# Good: (200, {'ok': True})
```

### 2. Sanitizing unexpected `500` errors

```python
def safe_api_wrapper(handler_fn):
    try:
        return 200, handler_fn()
    except Exception:
        # Log full traceback on server only; return safe generic message to client
        return 500, {"error": {"code": "INTERNAL_ERROR", "message": "Something went wrong. Please try again."}}

print(safe_api_wrapper(lambda: 1 / 0))
# Expected output: (500, {'error': {'code': 'INTERNAL_ERROR', 'message': 'Something went wrong. Please try again.'}})
```

## Common mistakes

- **Relying only on HTML `required` or React form checks**: Attackers send raw HTTP requests directly to `/api/...`, bypassing browser validation completely.
- **Returning raw database errors or stack traces in API responses**: Exposes table/column names, file paths, and SQL syntax to attackers.
- **Using `500 Internal Server Error` when a user sends bad JSON or invalid fields**: Validation failures are client mistakes (`400`/`422`), not server crashes (`500`).
- **Accepting arbitrary extra fields (`role: "admin"`) directly into DB `INSERT`/`UPDATE` (Mass Assignment)**: Always whitelist allowed fields explicitly before saving.

## Interview questions

1. **Why is server-side validation still required if the frontend already validates the form?**  
   Frontend code runs on the user's machine and can be bypassed with `curl`, DevTools, or scripts. Only server-side validation guarantees data integrity and security.

2. **What is the difference between `400 Bad Request` and `422 Unprocessable Content`?**  
   `400` typically means the request syntax is malformed (invalid JSON or missing body), while `422` means the JSON parsed fine but failed domain/semantic validation rules (like a negative price).

3. **What is a Mass Assignment vulnerability, and how do you prevent it?**  
   Passing `req.body` straight into an ORM `update()` lets an attacker set protected fields like `is_admin = true` or `balance = 99999`. Prevent it by destructuring/whitelisting only the exact permitted fields.

4. **Why should an API return a consistent error JSON structure across all routes?**  
   Frontend clients and mobile apps can write one shared error-parsing helper instead of special-casing string vs. array vs. nested error shapes per endpoint.

5. **How should you handle unexpected exceptions in an API endpoint?**  
   Catch them at a central error middleware, log the full stack trace and request ID internally on the server, and return a generic `500` JSON message without internal details to the client.

## References

- [MDN Web Docs — HTTP Response Status Codes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Status)
- [Python Standard Library — json](https://docs.python.org/3/library/json.html)
