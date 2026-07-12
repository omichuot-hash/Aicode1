# Platform Service: Workflow Engine & Task Graph

The Workflow Engine manages complex multitrack rendering tasks by orchestrating a Directed Acyclic Graph (DAG) of asynchronous background jobs.

---

## 1. Task Graph (DAG) Structure

Tasks can declare dependencies to ensure strict chronological processing:

```
[Screenplay Fountain Parse] 
        │
        ▼
[Storyboard Images SDXL] ────> [Voice Audio TTS]
        │                             │
        └──────────────┬──────────────┘
                       ▼
             [Final Timeline Render]
                       │
                       ▼
             [Subtitle Quality Audit]
```

---

## 2. Telemetry, Queue & Retries
- **Queuing:** Backed by celery/redis workers allowing parallel execution.
- **Failures & Retries:** Automatic exponential backoff configs (e.g. retry after 5s, 15s, 45s) for transient network timeouts.
- **Progress Tracking API:** Emits progress percentage coordinates (0% to 100%) and publishes events to an internal event bus.
- **Drizzle representation (`workflows`):**
```typescript
export const workflows = pgTable("workflows", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }),
  dagSteps: jsonb("dag_steps"), // JSON describing steps and dependencies
  status: varchar("status", { length: 50 }).default("pending"), // pending, running, completed, failed
  progress: doublePrecision("progress").default(0.0)
});
```
