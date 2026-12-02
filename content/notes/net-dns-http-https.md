---
topic_id: net-dns-http-https
skill: Computer Networks (HTTP/TCP)
title: DNS Lookup & HTTP vs HTTPS (TLS)
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
  - https://developer.mozilla.org/en-US/docs/Glossary/TLS
---

## Overview

"What happens when you type a URL into your browser and press Enter?" is arguably the single most famous networking interview question. To answer it well, you need to trace **DNS resolution** (domain name to IP address), **TCP handshake**, **TLS handshake (for HTTPS)**, and the **HTTP request/response cycle**.

## Key concepts

- **DNS (Domain Name System)**: Translates human-readable hostnames (like `api.skillbridge.in`) into IP addresses. Lookups check caches in order: **Browser cache -> OS cache -> Router/ISP Recursive Resolver -> Root (`.`) -> TLD (`.in`/`.com`) -> Authoritative Nameserver**.
- **HTTP vs. HTTPS**:
  - **HTTP** (port `80`): Sends headers and payloads in **plaintext**—anyone on the network (public Wi-Fi, ISP) can read or tamper with them.
  - **HTTPS** (port `443`): Wraps HTTP inside **TLS (Transport Layer Security)**, providing **confidentiality** (encryption), **integrity** (tamper detection), and **authentication** (server identity verified via a Certificate Authority).
- **How TLS Handshake Combines Asymmetric & Symmetric Crypto**:
  1. Server presents its **SSL/TLS certificate** (public key signed by a trusted CA).
  2. Client verifies the certificate and both sides agree on a **shared symmetric session key** using key exchange (e.g., ECDHE).
  3. All subsequent HTTP traffic is encrypted with fast **symmetric encryption** (AES/ChaCha20).

| Step | Protocol / Port | Purpose |
| --- | --- | --- |
| 1. Name lookup | DNS (UDP/TCP 53) | Resolve domain name -> IP address |
| 2. Transport connect | TCP (80 or 443) | 3-way handshake (`SYN`, `SYN-ACK`, `ACK`) |
| 3. Secure channel (HTTPS) | TLS (over TCP 443) | Verify cert + negotiate symmetric session key |
| 4. Data exchange | HTTP/1.1, HTTP/2, HTTP/3 | Send `GET /...` and receive `200 OK` |

## Examples

### 1. Recursive DNS cache lookup simulation

```python
def resolve_domain(domain, local_cache, authoritative_records):
    if domain in local_cache:
        return "CACHE_HIT", local_cache[domain]
    if domain in authoritative_records:
        ip = authoritative_records[domain]
        local_cache[domain] = ip
        return "RESOLVED", ip
    return "NXDOMAIN", None

cache = {}
auth = {"skillbridge.example": "203.0.113.10"}
print("Lookup 1:", resolve_domain("skillbridge.example", cache, auth))
print("Lookup 2:", resolve_domain("skillbridge.example", cache, auth))
# Expected output:
# Lookup 1: ('RESOLVED', '203.0.113.10')
# Lookup 2: ('CACHE_HIT', '203.0.113.10')
```

### 2. Parsing a URL into scheme, host, port, and path

```python
from urllib.parse import urlparse

parsed = urlparse("https://api.skillbridge.in/notes/sql-joins?tab=examples")
default_port = 443 if parsed.scheme == "https" else 80
print("Host:", parsed.hostname, "| Port:", parsed.port or default_port, "| Path:", parsed.path)
# Expected output: Host: api.skillbridge.in | Port: 443 | Path: /notes/sql-joins
```

## Common mistakes

- **Thinking HTTPS encrypts traffic with asymmetric RSA/ECDSA for every packet**: Asymmetric crypto is slow and is only used during the **TLS handshake** (authentication and key exchange); actual page/API data uses fast **symmetric encryption**.
- **Assuming HTTPS hides the domain name completely**: Standard DNS queries and the TLS SNI (Server Name Indication) field expose the destination hostname unless encrypted DNS (DoH/DoT) and ECH are used, though the URL path, headers, and body are fully encrypted.
- **Confusing `A`, `AAAA`, and `CNAME` DNS records**: `A` maps to IPv4, `AAAA` maps to IPv6, and `CNAME` aliases one domain name to another domain name.
- **Ignoring DNS TTL**: Stale DNS caches wait until TTL expires before picking up a new server IP.

## Interview questions

1. **What happens step-by-step when you open `https://example.com` in a browser?**  
   The browser resolves `example.com` via DNS (checking browser/OS/resolver caches up to root/TLD/authoritative servers), opens a TCP connection to port 443, completes the TLS handshake to verify the certificate and establish a symmetric session key, sends an HTTP `GET /` request, and renders the returned response.

2. **Why does HTTPS use both asymmetric and symmetric encryption?**  
   Asymmetric encryption (public/private keys) solves key distribution and server authentication without a pre-shared secret, while symmetric encryption is orders of magnitude faster for encrypting all bulk HTTP traffic.

3. **What is the role of a Certificate Authority (CA) in HTTPS?**  
   A CA digitally signs the server's public-key certificate. Because browsers ship with a trusted list of root CAs, the browser can verify that the certificate genuinely belongs to the domain and wasn't forged by an attacker.

4. **What is the difference between a DNS `A` record and a `CNAME` record?**  
   An `A` record points a domain directly to an IPv4 address, whereas a `CNAME` points a domain name to another canonical domain name.

5. **What is the difference between HTTP/1.1, HTTP/2, and HTTP/3?**  
   HTTP/1.1 sends one request at a time per TCP connection (or opens ~6 connections). HTTP/2 multiplexes many streams over a single TCP connection with header compression. HTTP/3 runs over QUIC (UDP) to eliminate TCP head-of-line blocking and speed up connection setup.

## References

- [MDN Web Docs — An Overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview)
- [MDN Web Docs Glossary — TLS](https://developer.mozilla.org/en-US/docs/Glossary/TLS)
