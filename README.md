# KiroMesh — Decentralized Multi-Agent Swarm Fabric

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-passing-brightgreen.svg)]()

> Developed for the **Kiroween 2026 Hackathon** ($100,000 Cash Pool).

KiroMesh is a lightweight, zero-dependency peer-to-peer telemetry and state synchronization network engineered for autonomous agent swarms.

---

## Key Features
- **Leaderless Peer Discovery**: Automatic neighbor heartbeat exchange and peer health management.
- **Conflict-Free State Replication**: Monotonic sequence and timestamp vector ordering.
- **Cosmic Dark Telemetry Dashboard**: Real-time visual monitoring of cluster topology and distributed state.
- **Built-in Kiro Spec Hooks**: Automated spec verification via `/.kiro/hooks/spec_validator.js`.

---

## Quickstart

```bash
# Clone and run
git clone https://github.com/sidsri14/kiromesh.git
cd kiromesh
npm start
```

Visit `http://localhost:7400` to inspect the live mesh topology.

---

## Testing

```bash
npm test
```
All unit and property tests execute natively via `node:test` with 0 external dependencies.

---

## Skeleton Crew Applications (2 Distinct Apps Built on `KiroMeshNode`)

To demonstrate the versatility of the lean `KiroMeshNode` skeleton (`src/mesh_node.mjs`), this repository includes two independent applications under `apps/`:

1. **`apps/swarm-task-router/` (`SwarmTaskRouter`)** — Autonomous capability-based task dispatcher that matches incoming workloads to healthy mesh peers and replicates task leases via gossip state.
   ```bash
   node apps/swarm-task-router/index.mjs
   ```
2. **`apps/edge-sla-watchdog/` (`EdgeSlaWatchdog`)** — Edge-node heartbeat & TTL expiration watchdog that detects stale peers and gossips high-severity SLA incident envelopes across the swarm.
   ```bash
   node apps/edge-sla-watchdog/index.mjs
   ```

Both applications are verified by automated unit tests in `test/apps.test.mjs` (`11/11` passing via `npm test`).
