# Operations & Deployment Guide: FilmAI Studio Enterprise

This document describes how to configure, run, build, and deploy the FilmAI Studio Enterprise platform in both local development and production environments.

---

## 1. Local Development Setup

### 1.1 Prerequisites
* **Bun**: Workspace runner and frontend compiler (`bun@1.3.14`).
* **Python**: Backend runtime (`python@3.14` or equivalent).

### 1.2 Step-by-Step Launch Sequence

1. **Install Monorepo Node Dependencies**:
   ```bash
   bun install
   ```

2. **Setup Python Environment & Dependencies**:
   ```bash
   cd services/orchestrator
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. **Database Migration & Seeding**:
   The development SQLite database file `filmai_studio_dev.db` initializes automatically on backend startup. The default administrator account is seeded:
   * **Admin Email**: `admin@filmai.local`
   * **Admin Password**: `Password123!`

4. **Launch Frontend Next.js Server**:
   From the project root directory:
   ```bash
   bun run dev
   # Server runs at http://localhost:3000
   ```

5. **Launch Backend FastAPI Server**:
   From the project root directory:
   ```bash
   python -m uvicorn services.orchestrator.main:app --host 127.0.0.1 --port 8000
   # API runs at http://127.0.0.1:8000, Docs at http://127.0.0.1:8000/docs
   ```

---

## 2. Docker & Containerized Operations

### 2.1 Multi-Container Local Deployment
Run the complete stack locally using Docker Compose:
```bash
docker-compose up --build
```
This launches:
* `web` container (serving Next.js frontend at port 3000).
* `orchestrator` container (serving FastAPI backend at port 8000).

### 2.2 Production Container Build
Build production-ready container profiles:
```bash
docker build -t filmai-web:latest -f apps/web/Dockerfile .
docker build -t filmai-orchestrator:latest -f services/orchestrator/Dockerfile .
```

---

## 3. Kubernetes & Helm Deployments

Kubernetes manifests are configured under `k8s/` and Helm Charts are configured under `helm/`:
* **Readiness & Liveness probes**: Expose TCP sockets on port 8000 and standard health check endpoints (`/api/v1/health`).
* **Helm Deployment Command**:
  ```bash
  helm upgrade --install filmai-studio ./helm/filmai-studio -f ./helm/values.production.yaml
  ```
