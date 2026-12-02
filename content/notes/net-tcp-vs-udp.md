---
topic_id: net-tcp-vs-udp
skill: Computer Networks (HTTP/TCP)
title: TCP 3-Way Handshake vs UDP
reference_links:
  - https://developer.mozilla.org/en-US/docs/Glossary/TCP
  - https://developer.mozilla.org/en-US/docs/Glossary/UDP
---

## Overview

At the Transport Layer (Layer 4), applications choose between **TCP** (reliable, ordered, connection-oriented) and **UDP** (fast, lightweight, connectionless). Placement interviewers test the **TCP 3-way handshake (`SYN`, `SYN-ACK`, `ACK`)**, **4-way teardown (`FIN`)**, **flow/congestion control**, and real-world scenarios where UDP beats TCP.

## Key concepts

- **TCP (Transmission Control Protocol)**:
  - **Connection-oriented**: Establishes a connection before sending data via the **3-way handshake**:
    1. Client -> Server: `SYN` (with initial sequence number `seq = x`).
    2. Server -> Client: `SYN-ACK` (`seq = y`, `ack = x + 1`).
    3. Client -> Server: `ACK` (`ack = y + 1`).
  - **Reliability & Ordering**: Uses sequence numbers, acknowledgements (`ACK`), checksums, and retransmissions so bytes arrive intact and in exact order.
  - **Flow Control vs. Congestion Control**: **Flow control** (sliding window / `rwnd`) stops a fast sender from overflowing a slow receiver's buffer; **congestion control** (`cwnd`, slow start) prevents overwhelming the network routers.
- **UDP (User Datagram Protocol)**:
  - **Connectionless**: No handshake; sends independent datagrams immediately with an 8-byte header (vs. 20+ bytes for TCP).
  - **No Retransmission or Ordering Guarantees**: If a packet drops, UDP does not wait or retransmit—making it ideal for **live video/voice calls, online gaming, and DNS lookups** where stale retransmitted packets are useless.

| Feature | TCP | UDP |
| --- | --- | --- |
| Connection setup | 3-way handshake | None (connectionless) |
| Reliability | Guaranteed (ACK + retransmit) | Best-effort (may drop/reorder) |
| Header size | 20 bytes minimum | 8 bytes |
| Speed / Latency | Higher overhead | Lower latency |
| Common protocols | HTTP/1.1, HTTP/2, SSH, SMTP | DNS, WebRTC media, QUIC (HTTP/3) |

## Examples

### 1. Simulating TCP 3-way handshake sequence numbers

```python
def tcp_handshake(client_isn, server_isn):
    syn = ("SYN", client_isn, None)
    syn_ack = ("SYN-ACK", server_isn, client_isn + 1)
    ack = ("ACK", client_isn + 1, server_isn + 1)
    return [syn, syn_ack, ack]

for step, seq, ack_num in tcp_handshake(100, 500):
    print(f"{step:7} | seq={seq} ack={ack_num}")
# Expected output:
# SYN     | seq=100 ack=None
# SYN-ACK | seq=500 ack=101
# ACK     | seq=101 ack=501
```

### 2. Comparing TCP byte-stream vs. UDP datagram framing

```python
# TCP delivers a continuous stream of bytes; UDP preserves message boundaries
udp_packets = [b"chunk1", b"chunk2"]
tcp_stream = b"".join(udp_packets)
print("UDP messages:", len(udp_packets), "| TCP stream bytes:", len(tcp_stream))
# Expected output: UDP messages: 2 | TCP stream bytes: 12
```

## Common mistakes

- **Confusing Flow Control with Congestion Control**: Flow control protects the **receiver's buffer** (`rwnd`), whereas congestion control protects the **intermediate network** (`cwnd`).
- **Saying "UDP is never reliable"**: Applications can build custom reliability on top of UDP when needed—**QUIC (used by HTTP/3)** runs over UDP and adds fast handshakes plus stream-level reliability without TCP's head-of-line blocking.
- **Forgetting why TCP uses a 3-way (not 2-way) handshake**: Both sides must confirm *both* directions of sequence numbers so an old delayed `SYN` cannot open a half-broken connection.
- **Using TCP for real-time audio/video calls**: Head-of-line blocking stalls all newer frames while waiting for one lost packet to be retransmitted.

## Interview questions

1. **Walk through the TCP 3-way handshake.**  
   First, the client sends `SYN(seq=x)`. Second, the server replies `SYN-ACK(seq=y, ack=x+1)`. Third, the client sends `ACK(ack=y+1)`. Data transfer can now begin reliably in both directions.

2. **Why does TCP connection termination take 4 steps (`FIN`, `ACK`, `FIN`, `ACK`)?**  
   Because TCP is full-duplex: each side closes its own sending half independently with a `FIN` and receives an `ACK` from the peer.

3. **When is UDP preferred over TCP?**  
   For latency-sensitive or small request/response traffic where dropping a stale packet is better than waiting for retransmission—such as live video/audio streaming, multiplayer gaming, and standard DNS queries.

4. **What is Head-of-Line (HOL) blocking in TCP?**  
   Because TCP must deliver bytes strictly in order, a single lost packet stalls delivery of all subsequent already-arrived packets at the receiver until the lost packet is retransmitted.

5. **What is the difference between flow control and congestion control?**  
   Flow control matches the sender's rate to what the receiver's buffer can accept, while congestion control adjusts the sending rate based on perceived network congestion.

## References

- [MDN Web Docs Glossary — TCP](https://developer.mozilla.org/en-US/docs/Glossary/TCP)
- [MDN Web Docs Glossary — UDP](https://developer.mozilla.org/en-US/docs/Glossary/UDP)
