"""
health.py — Platform health and readiness endpoints for FilmAI Studio Orchestrator.

Endpoints:
  GET /health       — Full diagnostics (DB latency, queue, disk, memory, app version)
  GET /health/ready — Kubernetes liveness probe (fast DB ping only)
  GET /health/live  — Kubernetes readiness probe (always returns 200 if app is up)
"""

import shutil
import time
import os
import psutil
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator.infrastructure.queue_engine import background_queue

router = APIRouter(prefix="/health", tags=["Platform Infrastructure Operations"])

APP_START_TIME = datetime.now(timezone.utc)
APP_VERSION = "1.0.0"


@router.get("", status_code=status.HTTP_200_OK)
async def check_platform_health_status(db: AsyncSession = Depends(get_db)):
    """
    Full platform diagnostics report.
    Returns: DB latency, queue depths, disk allocation, host memory, uptime.
    """
    # 1. DB Latency check
    start_time = time.perf_counter()
    db_status = "healthy"
    db_latency_ms = 0
    try:
        await db.execute(select(1))
        db_latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
    except Exception as e:
        db_status = f"unhealthy: {str(e)}"

    # 2. Disk usage info
    total, used, free = shutil.disk_usage(".")
    disk_usage_pct = round((used / total) * 100, 1)

    # 3. Host memory info
    mem = psutil.virtual_memory()
    memory_usage_pct = mem.percent

    # 4. Background jobs info
    queue_metrics = background_queue.metrics

    # 5. Uptime
    uptime_seconds = (datetime.now(timezone.utc) - APP_START_TIME).total_seconds()

    overall_status = "healthy" if db_status == "healthy" else "degraded"

    return JSONResponse(
        status_code=200 if overall_status == "healthy" else 503,
        content={
            "status": overall_status,
            "version": APP_VERSION,
            "uptime_seconds": round(uptime_seconds, 1),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "database": {
                "status": db_status,
                "latency_ms": db_latency_ms
            },
            "queue_broker": {
                "active_tasks_enqueued": len(background_queue.tasks),
                "completed_count": queue_metrics["completed_total"],
                "failed_count": queue_metrics["failed_total"],
                "dlq_count": queue_metrics["dlq_total"]
            },
            "resources": {
                "disk_free_gb": round(free / (1024 ** 3), 1),
                "disk_usage_pct": disk_usage_pct,
                "memory_usage_pct": memory_usage_pct,
                "memory_available_gb": round(mem.available / (1024 ** 3), 2)
            }
        }
    )


@router.get("/ready", status_code=status.HTTP_200_OK)
async def readiness_probe(db: AsyncSession = Depends(get_db)):
    """
    Kubernetes readiness probe.
    Returns 200 if DB is reachable and the service can serve traffic.
    Returns 503 if DB is unreachable.
    """
    try:
        start = time.perf_counter()
        await db.execute(select(1))
        latency_ms = round((time.perf_counter() - start) * 1000, 2)
        return {"ready": True, "db_latency_ms": latency_ms}
    except Exception as e:
        return JSONResponse(
            status_code=503,
            content={"ready": False, "reason": str(e)}
        )


@router.get("/live", status_code=status.HTTP_200_OK)
async def liveness_probe():
    """
    Kubernetes liveness probe.
    Always returns 200 if the process is alive and event loop is running.
    """
    return {
        "alive": True,
        "version": APP_VERSION,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
