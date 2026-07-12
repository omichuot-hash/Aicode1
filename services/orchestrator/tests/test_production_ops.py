import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import monitoring, cloud_infra

def _user_override():
    return models.User(
        id="user_test_ops",
        email="opstester@filmai.com",
        role="Admin"
    )

def setup_function():
    """Reset mutable in-memory states."""
    monitoring.error_logs = [
        {"id": "err_108f23", "timestamp": "2026-07-05T15:05:00Z", "exception": "TimeoutError", "message": "Database connection pool exhausted.", "service": "orchestrator"}
    ]
    cloud_infra.deployment_info = {
        "strategy": "canary",
        "canary_weight": 10,
        "active_color": "blue"
    }

def test_prometheus_metrics():
    client = TestClient(app)
    # /metrics does not require auth
    res = client.get("/api/v1/monitoring/metrics")
    assert res.status_code == 200
    assert "filmai_requests_total" in res.text
    assert "filmai_vram_allocated_bytes" in res.text

def test_loki_and_otel_telemetry():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Loki logs
        res = client.get("/api/v1/monitoring/loki/logs")
        assert res.status_code == 200
        assert "logs" in res.json()
        assert res.json()["count"] > 0
        
        # OTEL traces
        res = client.get("/api/v1/monitoring/opentelemetry/traces")
        assert res.status_code == 200
        assert "spans" in res.json()
    finally:
        app.dependency_overrides.clear()

def test_canary_and_blue_green_deployment():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Get deployments
        res = client.get("/api/v1/cloud-infra/deployments")
        assert res.status_code == 200
        assert res.json()["strategy"] == "canary"
        
        # Update Canary weight
        res = client.post("/api/v1/cloud-infra/deployments/canary/weight", json={"weight": 25})
        assert res.status_code == 200
        assert res.json()["new_weight"] == 25
        assert cloud_infra.deployment_info["canary_weight"] == 25
        
        # Switch Blue/Green
        res = client.post("/api/v1/cloud-infra/deployments/blue-green/switch")
        assert res.status_code == 200
        assert res.json()["current_active"] == "green"
        assert cloud_infra.deployment_info["active_color"] == "green"
        
        # Promote
        res = client.post("/api/v1/cloud-infra/deployments/promote")
        assert res.status_code == 200
        assert res.json()["active_color"] == "blue"
        assert cloud_infra.deployment_info["active_color"] == "blue"
    finally:
        app.dependency_overrides.clear()

def test_synthetic_error_trigger():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/monitoring/errors/trigger", json={
            "message": "Custom synthetic timeout exception alert."
        })
        assert res.status_code == 201
        assert res.json()["status"] == "triggered"
        
        # Check logs updated
        res_list = client.get("/api/v1/monitoring/errors")
        assert res_list.json()["count"] == 2
        assert res_list.json()["errors"][1]["message"] == "Custom synthetic timeout exception alert."
    finally:
        app.dependency_overrides.clear()
