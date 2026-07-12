import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure.multi_provider_engine import multi_provider_engine, ProviderProfile, AIModel

def _user_override():
    return models.User(id="user_test", email="model_test@filmai.com", role="Editor")

def setup_function():
    # Reset registry to default mock states in multi_provider_engine
    multi_provider_engine.providers = {
        "openai": ProviderProfile("openai", api_key_set=True),
        "gemini": ProviderProfile("gemini", api_key_set=True)
    }
    
    multi_provider_engine.models = {
        "openai-gpt-4o": AIModel("openai-gpt-4o", "GPT-4o (Omni)", "openai", ["text"], 380, 0.005, 1, ["gemini-1.5-pro"]),
        "gemini-1.5-pro": AIModel("gemini-1.5-pro", "Gemini 1.5 Pro", "gemini", ["text"], 280, 0.002, 2, ["openai-gpt-4o"])
    }
    
    multi_provider_engine.metrics = {
        "total_calls": 0,
        "total_usd_cost": 0.0,
        "total_tokens_processed": 0,
        "routing_failovers_triggered": 0
    }

def test_list_models():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/model-hub/models")
        assert res.status_code == 200
        data = res.json()
        assert len(data["models"]) == 2
        assert data["models"][0]["id"] == "openai-gpt-4o"
    finally:
        app.dependency_overrides.clear()

def test_register_and_delete_model():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/model-hub/models", json={
            "id": "claude-3-5-sonnet",
            "name": "Claude 3.5 Sonnet",
            "version": "v2",
            "provider": "claude",
            "capabilities": ["text"],
            "latency_ms": 400,
            "cost_per_1k_tokens": 0.003,
            "priority": 1,
            "fallbacks": []
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"

        # Verify model added
        res_list = client.get("/api/v1/model-hub/models")
        assert len(res_list.json()["models"]) == 3

        # Delete it
        res_del = client.delete("/api/v1/model-hub/models/claude-3-5-sonnet")
        assert res_del.status_code == 200
        assert res_del.json()["status"] == "deleted"
    finally:
        app.dependency_overrides.clear()

def test_provider_status_toggles():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/model-hub/providers/status", json={
            "provider_name": "openai",
            "status": "offline"
        })
        assert res.status_code == 200
        assert res.json()["new_status"] == "offline"
        assert multi_provider_engine.providers["openai"].status == "offline"
    finally:
        app.dependency_overrides.clear()

def test_routing_failover():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Case 1: Healthy routing (direct route)
        res_healthy = client.post("/api/v1/model-hub/route", json={
            "capability": "text",
            "prompt": "Hello",
            "target_model_id": "openai-gpt-4o"
        })
        assert res_healthy.status_code == 200
        assert res_healthy.json()["routed_model_id"] == "openai-gpt-4o"
        assert len(res_healthy.json()["fallback_logs"]) == 0

        # Case 2: Failover routing (openai offline, fallback to gemini)
        multi_provider_engine.providers["openai"].status = "offline"
        res_failover = client.post("/api/v1/model-hub/route", json={
            "capability": "text",
            "prompt": "Hello",
            "target_model_id": "openai-gpt-4o"
        })
        assert res_failover.status_code == 200
        assert res_failover.json()["routed_model_id"] == "gemini-1.5-pro"
        assert len(res_failover.json()["fallback_logs"]) >= 1
        assert "openai" in res_failover.json()["fallback_logs"][0]

        # Case 3: All offline (raises 503)
        multi_provider_engine.providers["gemini"].status = "offline"
        res_all_offline = client.post("/api/v1/model-hub/route", json={
            "capability": "text",
            "prompt": "Hello",
            "target_model_id": "openai-gpt-4o"
        })
        assert res_all_offline.status_code == 503
    finally:
        app.dependency_overrides.clear()

def test_metrics_tracking():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Route a prompt
        client.post("/api/v1/model-hub/route", json={
            "capability": "text",
            "prompt": "Hello"
        })
        
        # Verify tokens & costs
        res_m = client.get("/api/v1/model-hub/metrics")
        assert res_m.status_code == 200
        assert res_m.json()["total_calls"] == 1
        assert res_m.json()["total_usd_cost"] > 0
    finally:
        app.dependency_overrides.clear()
