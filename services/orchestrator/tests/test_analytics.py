import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import analytics

def _user_override():
    return models.User(id="user_test", email="analytics_test@filmai.com", role="Admin")

def setup_function():
    # Reset alerting logs to defaults
    analytics.alerts_history = [
        {"id": "alert_01", "level": "warning", "message": "Peak VRAM utilization exceeded 85% on worker_local_01.", "timestamp": "2026-07-05T14:00:00Z"},
        {"id": "alert_02", "level": "critical", "message": "Outage detected on Claude provider service endpoints.", "timestamp": "2026-07-05T14:15:00Z"}
    ]
    analytics.alerting_rules = {
        "vram_threshold_pct": 90,
        "cost_alert_threshold_usd": 10.0,
        "error_rate_threshold_pct": 5
    }

def test_get_dashboard_telemetry():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/analytics/dashboard")
        assert res.status_code == 200
        data = res.json()
        assert data["kpis"]["total_tokens_consumed"] == 2450000
        assert len(data["charts"]["token_usage_weekly"]) == 7
    finally:
        app.dependency_overrides.clear()

def test_get_agent_metrics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/analytics/agents")
        assert res.status_code == 200
        data = res.json()
        assert len(data) == 4
        assert data[0]["agent"] == "ScreenwriterAgent"
    finally:
        app.dependency_overrides.clear()

def test_get_workflow_metrics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/analytics/workflows")
        assert res.status_code == 200
        data = res.json()
        assert data["total_dag_executions"] == 340
        assert data["completion_success_rate_pct"] == 96.8
    finally:
        app.dependency_overrides.clear()

def test_get_projects_and_users_metrics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Projects
        res_proj = client.get("/api/v1/analytics/projects")
        assert res_proj.status_code == 200
        assert len(res_proj.json()) == 3
        assert res_proj.json()[0]["name"] == "Cyberpunk Cinematic Intro"

        # Users
        res_user = client.get("/api/v1/analytics/users")
        assert res_user.status_code == 200
        assert len(res_user.json()) == 3
        assert res_user.json()[0]["email"] == "director@filmai.com"
    finally:
        app.dependency_overrides.clear()

def test_get_errors_and_alerts():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Errors
        res_err = client.get("/api/v1/analytics/errors")
        assert res_err.status_code == 200
        assert len(res_err.json()) == 4
        assert res_err.json()[0]["error_type"] == "ProviderOutageError"

        # Alerts
        res_alert = client.get("/api/v1/analytics/alerts")
        assert res_alert.status_code == 200
        assert res_alert.json()["count"] == 2
    finally:
        app.dependency_overrides.clear()

def test_configure_alert_rules():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/analytics/alerts/rules", json={
            "vram_threshold_pct": 80,
            "cost_alert_threshold_usd": 25.5,
            "error_rate_threshold_pct": 8
        })
        assert res.status_code == 200
        assert res.json()["status"] == "updated"
        assert res.json()["rules"]["vram_threshold_pct"] == 80
        assert res.json()["rules"]["cost_alert_threshold_usd"] == 25.5
    finally:
        app.dependency_overrides.clear()
