---
topic_id: api-auth-jwt-sessions
skill: REST APIs
title: API Authentication (JWT & Sessions)
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Authentication
  - https://docs.python.org/3/library/hmac.html
---

## Overview

Almost every backend API needs to know **who is calling (Authentication)** and **what they are allowed to do (Authorization)**. In placement interviews, the classic comparison is **Session-based Auth (stateful cookies)** vs. **JWT (stateless signed tokens)**—including how JWT signatures work, why tokens are **signed (not encrypted)**, and how to handle **logout and token expiry**.

## Key concepts

- **Authentication vs. Authorization**: **Authentication (`401`)** verifies identity (password, OTP, token). **Authorization (`403`)** checks whether that verified user owns the record or has the required role (`admin`, `student`).
- **Session-Based Authentication**:
  1. User logs in; server creates a random `session_id` in Redis/DB and sets an `HttpOnly`, `Secure`, `SameSite` cookie.
  2. Browser sends the cookie automatically on each request; server looks up `session_id` in Redis/DB.
  3. **Instant revocation**: Deleting the session in Redis logs the user out immediately.
- **JWT (JSON Web Token)**:
  - Three Base64URL-encoded parts separated by dots: **`header.payload.signature`**.
  - **Signed, not encrypted**: Anyone who sees a JWT can decode the payload (`sub`, `exp`, `role`), so **never put passwords or secrets inside a JWT**. The HMAC/RSA signature ensures the payload was not tampered with.
  - **Access + Refresh Tokens**: Keep access tokens short-lived (`5–15 min`) and rotate longer-lived refresh tokens stored securely (`HttpOnly` cookie) so stolen access tokens expire quickly.

| Aspect | Server Session (Cookie) | JWT (Bearer Token) |
| --- | --- | --- |
| Where state lives | Server (Redis / DB) | Client (stateless token) |
| Instant logout / revoke | Easy (delete from Redis) | Harder (needs short TTL or blocklist) |
| Horizontal scaling | Needs shared Redis/DB | Any server with secret/public key verifies |
| Typical transport | `HttpOnly` Cookie | `Authorization: Bearer <token>` or Cookie |

## Examples

### 1. Signing and verifying a minimal HMAC-SHA256 token

```python
import base64
import hashlib
import hmac
import json

SECRET = b"demo-server-secret"

def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

def create_token(payload: dict) -> str:
    header = b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    body = b64url(json.dumps(payload).encode())
    sig = b64url(hmac.new(SECRET, f"{header}.{body}".encode(), hashlib.sha256).digest())
    return f"{header}.{body}.{sig}"

def verify_token(token: str) -> bool:
    parts = token.split(".")
    if len(parts) != 3:
        return False
    expected = b64url(hmac.new(SECRET, f"{parts[0]}.{parts[1]}".encode(), hashlib.sha256).digest())
    return hmac.compare_digest(parts[2], expected)

tok = create_token({"sub": "user_42", "role": "student"})
tampered = tok[:-1] + ("A" if tok[-1] != "A" else "B")
print("Valid:", verify_token(tok), "| Tampered:", verify_token(tampered))
# Expected output: Valid: True | Tampered: False
```

## Common mistakes

- **Putting sensitive data (passwords, SSNs) in a JWT payload**: Base64URL is encoding, *not* encryption—anyone can decode it with `atob()`.
- **Using `==` instead of constant-time comparison (`hmac.compare_digest`) for signatures**: Standard string `==` can leak signature bytes via timing side channels.
- **Accepting `"alg": "none"` in JWT verification libraries**: Always enforce the exact expected algorithm (`HS256` or `RS256`) on the server.
- **Checking only authentication (`if (!user)`) without ownership (`row.user_id === user.id`)**: Creates **IDOR (Insecure Direct Object Reference)** bugs where User A can read or delete User B's record by changing the ID in the URL.

## Interview questions

1. **Is a JWT encrypted by default?**  
   No. A standard JWS (JWT) is Base64URL-encoded and digitally **signed**, not encrypted. Anyone holding the token can read its claims, though they cannot forge or alter them without invalidating the signature.

2. **How do you handle logout or immediate revocation with JWTs?**  
   Use short-lived access tokens (e.g., 10–15 minutes) paired with server-tracked refresh tokens, or maintain a Redis token blocklist (`jti`) for revoked tokens until their `exp` time passes.

3. **Why should session/refresh cookies use `HttpOnly`, `Secure`, and `SameSite` flags?**  
   `HttpOnly` blocks JavaScript (`document.cookie`) from reading the cookie (mitigating XSS theft), `Secure` sends it only over HTTPS, and `SameSite` helps prevent CSRF attacks.

4. **What is an IDOR vulnerability and how do you prevent it?**  
   Insecure Direct Object Reference occurs when an API fetches `/notes/105` by ID without verifying that the logged-in user owns note `105`. Always scope queries by `user_id = current_user.id` (or enforce Row Level Security).

5. **When would you choose `RS256` (asymmetric) over `HS256` (symmetric) for JWTs?**  
   When an auth service signs tokens with a private key and multiple independent microservices verify them using only the public key, without sharing a secret across every service.

## References

- [MDN Web Docs — HTTP Authentication](https://developer.mozilla.org/en-US/docs/Web/HTTP/Authentication)
- [Python Standard Library — hmac](https://docs.python.org/3/library/hmac.html)
