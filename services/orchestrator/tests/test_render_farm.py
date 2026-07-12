import pytest
import uuid
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure.render_farm_engine import render_farm_engine, RenderWorker, RenderJob

def _user_override():
    return models.User(id="user_test", email="render_test@filmai.com", role="Editor")

def setup_function():
    # Reset render_farm_engine to default mock state
    render_farm_engine.workers = {
        "worker_local_01": RenderWorker("Local Workstation (GPU-01)", "127.0.0.1", "local", 1, 24576, 16, id_val="worker_local_01")
    }
    
    # Reset core CPU allocation to 0
    render_farm_engine.workers["worker_local_01"].cpu_cores_allocated = 0
    render_farm_engine.workers["worker_local_01"].gpus[0]["vram_allocated_mb"] = 0
    render_farm_engine.workers["worker_local_01"].gpus[0]["utilization_pct"] = 0

    render_farm_engine.jobs = {
        "job_render_01": RenderJob("proj_draft_01", "render", "high", 4096, 4)
    }
    render_farm_engine.jobs["job_render_01"].status = "running"
    render_farm_engine.jobs["job_render_01"].worker_id = "worker_local_01"
    render_farm_engine.jobs["job_render_01"].gpu_index = 0
    
    render_farm_engine.cache = {"asset_hash_01": "path/to/asset.mp4"}
    render_farm_engine.history.clear()

def test_list_workers():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/render-farm/workers")
        assert res.status_code == 200
        data = res.json()
        assert "workers" in data
        assert len(data["workers"]) == 1
        assert data["workers"][0]["id"] == "worker_local_01"
    finally:
        app.dependency_overrides.clear()

def test_register_worker():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/render-farm/workers", json={
            "name": "Cloud Node A100-02",
            "machine_ip": "10.0.4.16",
            "type": "remote",
            "gpus_count": 2,
            "vram_per_gpu_mb": 81920
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"
        
        # Verify the new worker is in cluster list
        res_list = client.get("/api/v1/render-farm/workers")
        assert len(res_list.json()["workers"]) == 2
    finally:
        app.dependency_overrides.clear()

def test_enqueue_job_and_scheduling():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Enqueue a job requiring VRAM load
        res = client.post("/api/v1/render-farm/queue", json={
            "project_id": "proj_draft_01",
            "task_type": "render",
            "priority": "high",
            "vram_required_mb": 8192
        })
        assert res.status_code == 200
        data = res.json()
        
        # Since local workstation RTX 4090 has 24GB free VRAM, the scheduler must assign it immediately!
        assert data["status"] == "running"
        assert data["worker_assigned"] == "worker_local_01"

        # Verify the workstation's allocated VRAM updated
        res_w = client.get("/api/v1/render-farm/workers")
        gpu_info = res_w.json()["workers"][0]["gpus"][0]
        assert gpu_info["vram_allocated_mb"] == 8192
    finally:
        app.dependency_overrides.clear()

def test_clear_renders_cache():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/render-farm/queue/clear-cache")
        assert res.status_code == 200
        assert res.json()["status"] == "cleared"
        assert len(render_farm_engine.cache) == 0
    finally:
        app.dependency_overrides.clear()

def test_metrics_and_auto_scaling():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Trigger manual scale-up
        res_scale = client.post("/api/v1/render-farm/queue/auto-scale")
        # Since queue has only completed/running jobs (0 queued), no scale-up is triggered
        assert res_scale.status_code == 200
        assert res_scale.json()["status"] == "scale_checked"

        # Enqueue a job that cannot be scheduled (RTX 4090 has 24GB VRAM, we enqueue a 100GB job)
        res_job = client.post("/api/v1/render-farm/queue", json={
            "project_id": "proj_draft_01",
            "task_type": "render",
            "priority": "critical",
            "vram_required_mb": 102400
        })
        assert res_job.status_code == 200
        # The job remains in queue because no online worker has 100GB free VRAM
        assert res_job.json()["worker_assigned"] is None

        # Now, trigger scale-up manual check since 1 job is queued
        res_scale_up = client.post("/api/v1/render-farm/queue/auto-scale")
        assert res_scale_up.json()["status"] == "scale_up_triggered"
        assert "worker_k8s_scaled" in res_scale_up.json()["added_worker_id"]
    finally:
        app.dependency_overrides.clear()
