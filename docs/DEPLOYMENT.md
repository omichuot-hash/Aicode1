# Infrastructure & Deployment Specification

This document details the configuration for local development and cloud production deployment of the FilmAI Studio platform.

## 1. Prerequisites & Host Requirements
* **Operating System:** Ubuntu 22.04 LTS (recommended for production nodes) or Windows 11 with WSL2 (local dev).
* **GPU Hardware:** NVIDIA GPU with CUDA support (Compute Capability 8.0+ / Ampere or Hopper architectures: RTX 3090, RTX 4090, A10G, A100).
* **NVIDIA Driver Version:** 525+ (compatible with CUDA 12.x).
* **Software Tools:** Docker 24+, Docker Compose v2, Node.js v20+, Bun v1.1+ (or pnpm), Python 3.11, UV package manager.

---

## 2. Local Development Environment Setup
Developers run the system using Docker Compose to spin up the supporting databases and workers.

### Dev Compose File (`docker-compose.dev.yml`)
```yaml
version: '3.8'

services:
  postgres:
    image: ankane/pgvector:latest
    environment:
      POSTGRES_DB: filmai_studio_dev
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: secretpassword
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  minio:
    image: minio/minio:latest
    ports:
      - "9000:9000"
      - "9001:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadminpassword
    command: server /data --console-address ":9001"

volumes:
  pgdata:
```

---

## 3. Production Architecture (Kubernetes)
For production scale, FilmAI Studio uses a Kubernetes cluster (e.g., GKE or EKS) containing dedicated GPU and CPU node pools.

```
                  [ Ingress Controller ]
                            |
           +----------------+----------------+
           |                                 |
     (CPU Node Pool)                  (GPU Node Pool)
   [ Next.js Frontends ]          [ Voice Engine Workers ]
  [ FastAPI Orchestrator ]        [ Video Render Workers ]
           |                                 |
           +----------------+----------------+
                            |
              [ Postgres + Redis + S3 Cluster ]
```

### Node Pool Mapping
1. **CPU Node Pool:** Handles API routing, user dashboards, and DB queries. Autoscale rules trigger based on CPU saturation (>70%).
2. **GPU Node Pool (Spot Instances):** Handles TTS, Whisper alignment, and local diffusion model inference. Configured to scale down to zero nodes when the Redis task queue is empty to optimize cloud spending.

---

## 4. CI/CD Release Pipeline (GitHub Actions)
On every merge to the `main` branch, the CI/CD pipeline triggers:
1. **Lint & Test:** Runs Jest/Vitest for frontend and Pytest for python packages.
2. **Build Docker Images:** Builds separate container tags:
   * `filmai-web:latest`
   * `filmai-orchestrator:latest`
   * `filmai-voice-engine:latest`
3. **Registry Push:** Pushes built containers to AWS ECR or Google Artifact Registry.
4. **Deploy:** Updates the Kubernetes deployment configurations using Helm charts.

---

## 5. Telemetry & Log Monitoring
* **Metrics:** Prometheus scrapes metrics from the FastAPI backend and GPU temperatures/memory via `nvidia-smi-exporter`.
* **Visual Dashboards:** Grafana dashboards monitor API response latency, Celery worker queue depth, and model inference throughput.
* **Tracing:** OpenTelemetry SDK is configured in python services to track end-to-end task completion times (from prompt submit to video render write-back).
