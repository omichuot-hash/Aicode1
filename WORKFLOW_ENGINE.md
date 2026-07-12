# Workflow & Scheduling Engine Manual

This document details the scheduling, task execution, and event-driven architecture of FilmAI Studio.

---

## 1. Topological DAG Orchestrator
Workflows are defined as Directed Acyclic Graphs (DAGs) representing sequential supervisor dependencies:
- **Dependency Sorting**: Resolves processing sequences before execution using simple topological sorting.
- **VRAM Constraint Schedulers**: Active execution steps check their cumulative memory weight against GPU thresholds (e.g. 16.0 GB limit). If the limit is reached, tasks delay execution until active resources release VRAM.

```
       [ screenplay_write ]
         /              \
        ▼                ▼
[ storyboard_gen ]     [ synthesize_voice ]
        \                /
         ▼              ▼
       [ composite_render ]
                │
                ▼
       [ subtitle_qa_checks ]
```

---

## 2. Background Queue & Retries
The platform manages background tasks using an asynchronous queue runner:
- **Asynchronous Dispatching**: Fast API routes offload complex processing workloads using background workers (`asyncio.create_task` & `BackgroundTasks`).
- **Exponential Backoff**: If an external LLM provider endpoint raises errors, the scheduler retries the task, increasing backoff delays ($2^{attempt}$ seconds) up to a maximum of 3 retries.
- **Dead-Letter Queue (DLQ)**: If a job fails all retry attempts, it is sent to the DLQ, and a failure alert event is broadcast.

---

## 3. Event Bus Broker
A decoupled Publish/Subscriber (`EventBus`) broker acts as the central coordinator:
- **Events Broadcast**: Broadcasters emit events like `job_completed`, `agent_start`, or `collaborator_invited`.
- **Subscribers**: Systems like the Notification Service listen for events to generate visual user dashboard alerts and logs.
- **Real-time Logs**: Telemetry streams are written to workflow logs to display progress indicators on the frontend.
