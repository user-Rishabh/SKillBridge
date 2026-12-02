---
topic_id: net-osi-tcp-ip
skill: Computer Networks (HTTP/TCP)
title: OSI Model & TCP/IP Layers
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
  - https://docs.python.org/3/library/socket.html
---

## Overview

Networking rounds in campus placements almost always start with the **7-layer OSI model** and the **4-layer TCP/IP model**. Knowing what each layer does, how **encapsulation** adds headers as data travels down the stack, and which protocols/devices operate at which layer lets you debug connectivity issues methodically instead of guessing.

## Key concepts

- **Why Layering Exists**: Splits complex network communication into independent modules so an HTTP app does not care whether traffic travels over Wi-Fi, Ethernet, or fiber.
- **OSI 7 Layers (Top to Bottom)**:
  - **7. Application**: User-facing protocols (`HTTP`, `DNS`, `SMTP`).
  - **6. Presentation**: Data formatting, compression, and encryption (`TLS/SSL` conceptually).
  - **5. Session**: Session setup, checkpointing, and teardown.
  - **4. Transport**: End-to-end process delivery, ports, reliability (`TCP`, `UDP`).
  - **3. Network**: Logical addressing (`IP`) and routing across networks (Routers).
  - **2. Data Link**: Physical node-to-node delivery on the same LAN using **MAC addresses** (Switches).
  - **1. Physical**: Raw bits as electrical, optical, or radio signals (cables, hubs).
- **TCP/IP 4-Layer Model**: Combines OSI layers 5–7 into **Application**, keeps **Transport**, renames Network to **Internet**, and combines 1–2 into **Network Access (Link)**.
- **Encapsulation**: Going down the sender stack wraps data as `Payload -> Segment (TCP) -> Packet (IP) -> Frame (Ethernet) -> Bits`. The receiver unwraps (decapsulates) layer by layer.

| OSI Layer | TCP/IP Layer | Unit (PDU) | Key Protocols / Addressing |
| --- | --- | --- | --- |
| 7–5 (App, Pres, Sess) | Application | Data / Message | HTTP, DNS, TLS |
| 4 (Transport) | Transport | Segment / Datagram | TCP, UDP (Port numbers) |
| 3 (Network) | Internet | Packet | IPv4, IPv6, ICMP (IP addresses) |
| 2 (Data Link) | Network Access | Frame | Ethernet, Wi-Fi (MAC addresses) |
| 1 (Physical) | Network Access | Bits | Fiber, Copper, Radio |

## Examples

### 1. Simulating encapsulation down the TCP/IP stack

```python
def encapsulate(app_payload, src_port, dst_port, src_ip, dst_ip, src_mac, dst_mac):
    segment = {"tcp": f"{src_port}->{dst_port}", "data": app_payload}
    packet = {"ip": f"{src_ip}->{dst_ip}", "segment": segment}
    frame = {"eth": f"{src_mac}->{dst_mac}", "packet": packet}
    return frame

def decapsulate(frame):
    return frame["packet"]["segment"]["data"]

wire_frame = encapsulate("GET /dashboard", 51422, 443, "10.0.0.5", "93.184.216.34", "AA:BB", "CC:DD")
print("Recovered payload:", decapsulate(wire_frame))
# Expected output: Recovered payload: GET /dashboard
```

### 2. Inspecting local hostname and IP resolution via `socket`

```python
import socket

host = "localhost"
ip = socket.gethostbyname(host)
print(f"{host} -> {ip}")
# Expected output: localhost -> 127.0.0.1
```

## Common mistakes

- **Confusing IP addresses with MAC addresses**: An **IP address** (Layer 3) identifies a host across networks and changes when you switch Wi-Fi networks; a **MAC address** (Layer 2) is burned into the network interface for local LAN delivery.
- **Placing HTTP at Layer 4 or TCP at Layer 3**: `HTTP` is Layer 7 (Application), `TCP/UDP` are Layer 4 (Transport), and `IP` is Layer 3 (Network).
- **Forgetting what switches vs. routers operate on**: Classic switches forward **frames** using MAC addresses (Layer 2); routers forward **packets** using IP addresses (Layer 3).
- **Saying TLS replaces TCP**: TLS runs *on top of* TCP (between Transport and Application) to encrypt application data; it still needs TCP for reliable delivery.

## Interview questions

1. **Name the 7 layers of the OSI model in order.**  
   From top (7) to bottom (1): Application, Presentation, Session, Transport, Network, Data Link, Physical.

2. **How does the TCP/IP model map to the OSI model?**  
   TCP/IP merges OSI layers 5–7 into the Application layer, keeps Transport and Internet (Network), and merges Data Link and Physical into the Network Access (Link) layer.

3. **Why do we need both IP addresses and MAC addresses?**  
   IP addresses provide hierarchical routing across different networks worldwide (Layer 3), while MAC addresses deliver frames to the exact physical interface on the current local network hop (Layer 2).

4. **What is the difference between a hub, a switch, and a router?**  
   A hub broadcasts electrical signals to all ports (Layer 1), a switch forwards frames only to the destination MAC port (Layer 2), and a router forwards packets between different IP networks (Layer 3).

5. **What is encapsulation in networking?**  
   As data moves down the sender's protocol stack, each layer wraps the upper layer's payload with its own header (and sometimes trailer), such as TCP ports, IP addresses, and MAC addresses.

## References

- [MDN Web Docs — An Overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview)
- [Python Standard Library — socket](https://docs.python.org/3/library/socket.html)
