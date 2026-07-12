# Distributed Worker Cluster Architecture Manual

This document details the configuration parameters and cluster operations of the **Distributed Worker Pool** in FilmAI Studio.

---

## 1. Worker Node Types
The cluster registry divides active nodes into three categories:
- **Local Workstations**: Local workstation GPUs registered with local loopback endpoints (`127.0.0.1`). Excellent for quick, low-cost rendering tasks.
- **Remote Cloud VMs**: Virtual machines (e.g. AWS EC2, GCP Compute) registered over network endpoints. Equipped with high-end cards (NVIDIA A100, A10G).
- **Kubernetes Pods**: Containerized render instances spawned dynamically via Kubernetes horizontal pod autoscaling rules.

---

## 2. Telemetry Monitoring
Every worker registers a daemon telemetry reporter that relays health stats every 3 seconds:
- **Core CPU Load**: Visualized load averages to adjust thread task queues.
- **GPU Temperatures**: Checks temperature thresholds (celsius) to prevent thermal throttling.
- **Network Latency**: Reports speed in Mbps to gauge frame upload capacity constraints.

---

## 3. Failed Job Recovery & Backoffs
Jobs that experience transient errors are governed by the retry engine:
- **Automatic Retries**: If a worker node goes offline, the job is re-routed, decrementing `retries_left` (max 3) and applying a backoff delay.
- **Dead-Letter Queue (DLQ)**: Hard failures are routed to the DLQ.
- **Manual Recovery**: Administrators can trigger recovery via the UI, reset retries metrics, and re-enqueue jobs back to standard queues.

---

## 4. Kubernetes Autoscaling Policies
The Autoscaling Manager evaluates backlogs to regulate worker counts:
- **Scale Up Trigger**: If queue jobs count exceeds threshold limits (>0 queued jobs), a new remote container pod is registered.
- **Scale Down trigger**: Local resources scaling checks reclaim idle scaled nodes.
