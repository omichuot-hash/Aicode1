import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import cloud_infra

def _user_override():
    return models.User(id="user_test", email="cloud_test@filmai.com", role="Admin")

def setup_function():
    # Reset cluster states to defaults
    cloud_infra.system_replica_count = 3
    cloud_infra.backup_history_files = ["backup_snapshot_2026_07_05_1200.sql.gz"]
    cloud_infra.audit_logs = [
        {"timestamp": "2026-07-05T14:00:00Z", "actor": "director@filmai.com", "action": "Manual database backup created.", "ip_address": "192.168.1.45"},
        {"timestamp": "2026-07-05T14:10:00Z", "actor": "admin@filmai.com", "action": "Scaled backend deployment replicas to 3.", "ip_address": "192.168.1.1"}
    ]
    cloud_infra.gpu_workers = {
        "worker_node_01": {
            "id": "worker_node_01",
            "host": "gpu-worker-us-east-1.internal",
            "gpu_model": "NVIDIA H100 Tensor Core",
            "vram_gb": 80,
            "status": "online"
        }
    }

def test_get_cluster_status():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/cloud-infra/status")
        assert res.status_code == 200
        data = res.json()
        assert data["postgres_cluster"]["status"] == "healthy"
        assert data["redis_cluster"]["shards_count"] == 3
        assert data["object_storage_s3"]["bucket_name"] == "filmai-assets-bucket"
    finally:
        app.dependency_overrides.clear()

def test_scale_replicas():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/cloud-infra/scale", json={"replicas": 5})
        assert res.status_code == 200
        assert res.json()["new_replicas"] == 5
        assert cloud_infra.system_replica_count == 5
    finally:
        app.dependency_overrides.clear()

def test_register_gpu_worker():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/cloud-infra/workers/register", json={
            "host": "gpu-worker-us-west-1.internal",
            "gpu_model": "NVIDIA RTX 4090",
            "vram_gb": 24
        })
        assert res.status_code == 200
        assert res.json()["status"] == "registered"
        
        # Verify length increment
        assert len(cloud_infra.gpu_workers) == 2
    finally:
        app.dependency_overrides.clear()

def test_backup_and_disaster_recovery():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Backup
        res_backup = client.post("/api/v1/cloud-infra/backups")
        assert res_backup.status_code == 200
        assert len(cloud_infra.backup_history_files) == 2
        
        # Restore
        res_restore = client.post("/api/v1/cloud-infra/restore")
        assert res_restore.status_code == 200
        assert res_restore.json()["status"] == "restored"
        assert res_restore.json()["restored_from"] == cloud_infra.backup_history_files[-1]
    finally:
        app.dependency_overrides.clear()

def test_get_audit_logs():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/cloud-infra/audit-logs")
        assert res.status_code == 200
        assert res.json()["count"] == 2
    finally:
        app.dependency_overrides.clear()
