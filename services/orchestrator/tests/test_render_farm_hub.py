import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure import render_farm_engine as farm_module

# ─── Auth override ───
def _user_override():
    return models.User(
        id="user_test_farm",
        email="farmtester@filmai.com",
        role="Admin"
    )

def setup_function():
    """Reset mutable in-memory state between tests."""
    farm_module.render_farm_engine.jobs.clear()
    farm_module.render_farm_engine.history.clear()
    farm_module.render_farm_engine.cache = {
        "asset_hash_208f238c": "/storage/renders/cached_scene_01.mp4"
    }
    farm_module.render_farm_engine.workers = {
        "worker_local_01": farm_module.RenderWorker("Local Workstation (GPU-01)", "127.0.0.1", "local", 1, 24576, 16, id_val="worker_local_01"),
        "worker_remote_01": farm_module.RenderWorker("Cloud Node (A100-01)", "10.0.4.15", "remote", 1, 81920, 64, id_val="worker_remote_01")
    }

def test_list_and_register_workers():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res = client.get("/api/v1/render-farm/workers")
        assert res.status_code == 200
        data = res.json()
        assert data["count"] == 2
        
        # Register
        res = client.post("/api/v1/render-farm/workers", json={
            "name": "Local Workstation (GPU-02)",
            "machine_ip": "127.0.0.1",
            "type": "local",
            "gpus_count": 1,
            "vram_per_gpu_mb": 12288,
            "cpu_cores": 8
        })
        assert res.status_code == 200
        assert "worker_id" in res.json()
        
        # Verify list updated
        res = client.get("/api/v1/render-farm/workers")
        assert res.json()["count"] == 3
    finally:
        app.dependency_overrides.clear()

def test_enqueue_job_and_scheduling():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Enqueue high VRAM job
        res = client.post("/api/v1/render-farm/queue", json={
            "project_id": "proj_draft_01",
            "task_type": "render",
            "priority": "high",
            "vram_required_mb": 4096,
            "cpu_cores_required": 4,
            "dependencies": []
        })
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "running"  # Should start running on local GPU
        assert data["worker_assigned"] == "worker_local_01"
        assert data["gpu_index"] == 0
        
        # Enqueue job with dependencies
        res = client.post("/api/v1/render-farm/queue", json={
            "project_id": "proj_draft_01",
            "task_type": "tts",
            "priority": "medium",
            "vram_required_mb": 2048,
            "cpu_cores_required": 2,
            "dependencies": [data["job_id"]]
        })
        assert res.status_code == 200
        assert res.json()["status"] == "queued"  # Blocked by dependency
    finally:
        app.dependency_overrides.clear()

def test_manual_job_recovery():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Add failed job directly
        failed_job = farm_module.RenderJob("proj_draft_01", "render", "high", 4096, 4)
        failed_job.status = "failed"
        failed_job.id = "job_failed_01"
        farm_module.render_farm_engine.jobs["job_failed_01"] = failed_job
        
        # Try recovering active failed job
        res = client.post("/api/v1/render-farm/queue/job_failed_01/recover")
        assert res.status_code == 200
        assert res.json()["status"] == "recovered"
        
        # Check logs
        res = client.get("/api/v1/render-farm/queue/job_failed_01/logs")
        assert res.status_code == 200
        assert any("recovery triggered" in log for log in res.json()["logs"])
    finally:
        app.dependency_overrides.clear()

def test_cost_estimator():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/render-farm/queue/estimate-cost", json={
            "resolution": "4k",
            "frames": 600,
            "gpu_target": "a100"
        })
        assert res.status_code == 200
        data = res.json()
        assert data["estimated_cost_usd"] == 90.00  # 600 * 3.0 * 0.05
        assert data["estimated_duration_sec"] == 10.0  # (600 / 30.0) * 0.5
    finally:
        app.dependency_overrides.clear()

def test_cache_and_metrics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Clear Cache
        res = client.post("/api/v1/render-farm/queue/clear-cache")
        assert res.status_code == 200
        assert res.json()["cache_size"] == 0
        assert len(farm_module.render_farm_engine.cache) == 0
        
        # Metrics
        res = client.get("/api/v1/render-farm/metrics")
        assert res.status_code == 200
        assert "performance" in res.json()
        assert "auto_scaling" in res.json()
    finally:
        app.dependency_overrides.clear()

def test_autoscaling_nodes():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Set queue job
        farm_module.render_farm_engine.enqueue_render_job("proj_draft_01", "render", "high", 100000, 128) # exceeding limits to force queueing
        
        # Trigger autoscale checks
        res = client.post("/api/v1/render-farm/queue/auto-scale")
        assert res.status_code == 200
        assert res.json()["status"] == "scale_up_triggered"
        assert "added_worker_id" in res.json()
        
        # Verify node added is a k8s pod type
        res = client.get("/api/v1/render-farm/workers")
        workers = res.json()["workers"]
        assert any(w["type"] == "k8s_pod" for w in workers)
    finally:
        app.dependency_overrides.clear()
