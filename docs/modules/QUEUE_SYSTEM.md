# Module Specification: Queue & Worker System (QUEUE_SYSTEM)

## 1. Purpose
Manages task queuing, load balancing, model scheduling, and dynamic worker autoscaling.

## 2. Features
* Redis-backed priority queuing (High, Medium, Batch routing layers).
* Worker load-shedding (automatic task routing based on worker RAM and VRAM footprints).
* Real-time task metrics tracking.
* Retries with exponential backoffs and dead-letter queue (DLQ) containment.

## 3. User Flow
1. Internal subsystem enqueues a background task.
2. The queue broker evaluates the task priority, routing it to the appropriate Redis key list.
3. Idle workers poll the queue. The model scheduler verifies VRAM capacities, loads weights, and runs the task.
4. If a task crashes, the system registers the exception, retries the job, or forwards it to the DLQ.

## 4. UI Components
* **Task Monitor Panel:** Developer dashboard detailing active queues, worker nodes, and task statuses.
* **Worker Logs Console:** Log stream displaying error tracks and queue latencies.

## 5. Database Tables
* `render_jobs`: Links task statuses to database records.
* `queue_metrics`: Caches throughput logs and queue sizes.

## 6. API Endpoints
* **GET** `/api/v1/queue/status` (aggregated overview of active queues and worker loads).
* **POST** `/api/v1/queue/tasks/{id}/retry` (forces manual task retry).

## 7. AI Workflow
* **VRAM Allocator:** Evaluates GPU memory thresholds before loading models, purging idle model weights to prevent out-of-memory errors.

## 8. Background Jobs
* **Scale-Out Daemon:** Monitor checking queue depth and spinning up new containers if thresholds are crossed.
* **DLQ Pruner:** Auto-archives unresolved tasks older than 7 days.

## 9. Future Scalability
* Dynamic multi-region task distribution (routing tasks to regions with cheaper electricity rates or available GPU spot instances).
