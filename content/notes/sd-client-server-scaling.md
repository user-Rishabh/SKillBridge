---
topic_id: sd-client-server-scaling
skill: System Design Basics
title: Vertical vs Horizontal Scaling & Load Balancers
reference_links:
  - https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview
  - https://docs.python.org/3/library/itertools.html#itertools.cycle
---

## Overview

When an application grows from 100 users to 100,000 concurrent users, a single server eventually runs out of CPU, RAM, or network bandwidth. In fresher and SDE-1 interviews, system design discussions almost always begin with **vertical vs. horizontal scaling**, **stateless services**, and **load balancers** that distribute incoming traffic across multiple machines without a single point of failure.

## Key concepts

- **Vertical Scaling (Scale Up)**: Upgrading a single machine with a faster CPU, more RAM, or larger SSD. Simple (no code changes), but hits a hardware ceiling and leaves a **single point of failure**.
- **Horizontal Scaling (Scale Out)**: Adding more commodity servers behind a **Load Balancer**. Supports near-linear capacity growth and high availability, provided your application servers are **stateless**.
- **Stateless vs. Stateful Servers**: A stateless server stores session data in an external store (like Redis or JWTs) rather than local RAM, so *any* server can handle *any* user request.
- **Load Balancer Algorithms**:
  - **Round Robin**: Cycles through servers sequentially (`S1 -> S2 -> S3 -> S1`).
  - **Weighted Round Robin**: Sends more traffic to stronger machines.
  - **Least Connections**: Routes to the server with the fewest active requests (great when requests vary in duration).
  - **IP Hash**: Maps client IP to a consistent server (useful only when sticky sessions are unavoidable).
- **Health Checks**: The load balancer periodically pings `/health` on each backend; unhealthy nodes are automatically removed from rotation.

| Dimension | Vertical Scaling | Horizontal Scaling |
| --- | --- | --- |
| How it scales | Bigger single machine | More machines in a pool |
| Hardware limit | Hard ceiling | Practically unlimited |
| Single point of failure | Yes | No (if load balancer is redundant) |
| App architecture needed | Any | Stateless servers + shared state store |

## Examples

### 1. Round Robin vs. Least Connections routing simulation

```python
def route_round_robin(servers, request_count):
    counts = {s: 0 for s in servers}
    for i in range(request_count):
        chosen = servers[i % len(servers)]
        counts[chosen] += 1
    return counts

def route_least_connections(active_conns, incoming):
    conns = dict(active_conns)
    routed = []
    for _ in range(incoming):
        chosen = min(conns, key=lambda s: conns[s])
        conns[chosen] += 1
        routed.append(chosen)
    return routed

print("Round robin:", route_round_robin(["S1", "S2", "S3"], 7))
print("Least conn :", route_least_connections({"S1": 5, "S2": 1, "S3": 3}, 3))
# Expected output:
# Round robin: {'S1': 3, 'S2': 2, 'S3': 2}
# Least conn : ['S2', 'S2', 'S2']
```

### 2. Simple health-check filter before routing

```python
def healthy_pool(servers):
    return [s["id"] for s in servers if s["healthy"]]

nodes = [
    {"id": "app-1", "healthy": True},
    {"id": "app-2", "healthy": False},
    {"id": "app-3", "healthy": True},
]
print("Active pool:", healthy_pool(nodes))
# Expected output: Active pool: ['app-1', 'app-3']
```

## Common mistakes

- **Storing user login sessions in server RAM (`in-memory dict`) behind a load balancer**: Users get randomly logged out when their next request hits a different server. Move sessions to Redis or use signed JWTs.
- **Forgetting that the Load Balancer itself can be a single point of failure**: Production setups run active-passive or active-active redundant load balancers with DNS failover.
- **Using sticky sessions by default**: Pinning a user to one server creates uneven load hotspots and breaks seamless failover when that node restarts.
- **Scaling the app tier while leaving a single unindexed database**: App servers scale easily, but all requests still funnel into one database unless you also add caching or read replicas.

## Interview questions

1. **What is the difference between vertical scaling and horizontal scaling?**  
   Vertical scaling adds more CPU/RAM to a single server (simple, but bounded and a single point of failure). Horizontal scaling adds more servers behind a load balancer (fault-tolerant and scalable, but requires stateless design).

2. **Why must web servers be stateless for horizontal scaling?**  
   Because any request from a user may be routed to any healthy server. If state lives in a shared store (like Redis or a database) rather than local RAM, every server can handle any request identically.

3. **When is Least Connections better than Round Robin?**  
   When requests have uneven processing times (for example, some API calls take 10 ms while report exports take 4 seconds). Least Connections avoids overloading a server still busy with long-running requests.

4. **What is the difference between an L4 (Transport) and an L7 (Application) load balancer?**  
   An L4 load balancer routes packets based on IP and TCP/UDP port without inspecting payloads (very fast). An L7 load balancer inspects HTTP headers, URLs, and cookies so it can route `/api/*` and `/images/*` to different server pools.

5. **How does a load balancer know when a backend server crashes?**  
   It runs periodic active health checks (e.g., `GET /health` every few seconds) and stops routing traffic to any server that fails consecutive checks.

## References

- [MDN Web Docs — An Overview of HTTP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview)
- [Python Standard Library — itertools.cycle](https://docs.python.org/3/library/itertools.html#itertools.cycle)
