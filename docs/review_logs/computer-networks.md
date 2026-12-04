# Review Log — Computer Networks (HTTP/TCP)

Reviewed all 4 newly authored notes in `/content/notes/net-*.md` for technical accuracy, runnable code, and interview Q&As:

- `net-osi-tcp-ip.md`: Verified `encapsulate`/`decapsulate` and `socket.gethostbyname("localhost")` (`127.0.0.1`); OSI 7-layer vs TCP/IP 4-layer mapping is accurate.
- `net-tcp-vs-udp.md`: Verified `tcp_handshake(100, 500)` (`SYN`, `SYN-ACK`, `ACK`) and byte-stream vs datagram framing; HOL blocking and flow vs congestion control Q&A are accurate.
- `net-dns-http-https.md`: Verified `resolve_domain` (`RESOLVED`, `CACHE_HIT`) and `urlparse` (`443`, `/notes/sql-joins`); TLS asymmetric+symmetric explanation is accurate.
- `net-http-status-methods.md`: Verified `handle_request` (`401`, `403`, `200`) and `PUT` vs `POST` idempotency (`1` vs `3`).
