import shutil
import time
import os
import psutil
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from services.orchestrator.database import get_db
from services.orchestrator.infrastructure.queue_engine import background_queue

router = APIRouter(prefix="/health", tags=["Platform Infrastructure Operations"])

@router.get("", status_code=status.HTTP_200_OK)
async def check_platform_health_status(db: AsyncSession = Depends(get_db)):
    """
    Returns platform diagnostics:
    - PostgreSQL connection latency
    - Queue depths
    - Workspace disk allocation
    - Host memory statistics
    """
    # 1. DB Latency check
    start_time = time.time()
    db_status = "healthy"
    db_latency_ms = 0
    try:
        # Standard select 1
        await db.execute(select(1))
        db_latency_ms = int((time.time() - start_time) * 1000)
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

    return {
        "status": "healthy" if db_status == "healthy" else "degraded",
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
            "memory_usage_pct": memory_usage_pct
        }
    }
