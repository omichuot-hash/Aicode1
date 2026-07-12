import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure import multi_provider_engine as mp_module

# ─── Auth override ───
def _user_override():
    return models.User(
        id="user_test_mp",
        email="mptester@filmai.com",
        role="Admin"
    )

def setup_function():
    """Reset mutable in-memory state between tests."""
    mp_module.multi_provider_engine.providers = {
        "openai": mp_module.ProviderProfile("openai", api_key_set=True),
        "gemini": mp_module.ProviderProfile("gemini", api_key_set=True),
        "claude": mp_module.ProviderProfile("claude", api_key_set=True),
        "deepseek": mp_module.ProviderProfile("deepseek", api_key_set=True),
        "qwen": mp_module.ProviderProfile("qwen", api_key_set=False),
        "grok": mp_module.ProviderProfile("grok", api_key_set=True),
        "ollama": mp_module.ProviderProfile("ollama", api_key_set=False),
        "openrouter": mp_module.ProviderProfile("openrouter", api_key_set=False)
    }
    mp_module.multi_provider_engine.models = {
        "openai-gpt-4o": mp_module.AIModel("openai-gpt-4o", "GPT-4o", "openai", ["text"], 380, 0.005, 1, ["gemini-1.5-pro"]),
        "gemini-1.5-pro": mp_module.AIModel("gemini-1.5-pro", "Gemini 1.5 Pro", "gemini", ["text"], 280, 0.002, 2, ["openai-gpt-4o"]),
        "deepseek-chat": mp_module.AIModel("deepseek-chat", "DeepSeek", "deepseek", ["text"], 150, 0.0002, 1, ["gemini-1.5-pro"])
    }
    mp_module.multi_provider_engine.metrics = {
        "total_calls": 0,
        "total_usd_cost": 0.0,
        "total_tokens_processed": 0,
        "routing_failovers_triggered": 0
    }

def test_list_and_register_models():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res = client.get("/api/v1/model-hub/models")
        assert res.status_code == 200
        assert res.json()["count"] == 3
        
        # Register
        res = client.post("/api/v1/model-hub/models", json={
            "id": "qwen-max",
            "name": "Qwen 2.5 Max",
            "version": "v2.5",
            "provider": "qwen",
            "capabilities": ["text"],
            "latency_ms": 200,
            "cost_per_1k_tokens": 0.0004,
            "priority": 1,
            "fallbacks": []
        })
        assert res.status_code == 200
        assert res.json()["status"] == "success"
        
        # Delete
        res = client.delete("/api/v1/model-hub/models/qwen-max")
        assert res.status_code == 200
        assert res.json()["status"] == "deleted"
    finally:
        app.dependency_overrides.clear()

def test_optimized_routing():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Route: cost optimized (should pick deepseek-chat because cost is 0.0002)
        res = client.post("/api/v1/model-hub/route/optimize", json={
            "capability": "text",
            "strategy": "cost",
            "prompt": "Test cost routing"
        })
        assert res.status_code == 200
        assert res.json()["routed_model_id"] == "deepseek-chat"
        
        # Route: latency optimized (should pick gemini-1.5-pro because latency is 280, deepseek is 150 but let's check)
        # Wait, deepseek is 150, gemini is 280, openai is 380.
        # So deepseek is both lower cost AND lower latency.
        # Let's set deepseek latency high to test latency selector.
        mp_module.multi_provider_engine.models["deepseek-chat"].latency_ms = 900
        
        res = client.post("/api/v1/model-hub/route/optimize", json={
            "capability": "text",
            "strategy": "latency",
            "prompt": "Test latency routing"
        })
        assert res.status_code == 200
        assert res.json()["routed_model_id"] == "gemini-1.5-pro"  # 280ms is faster than 900ms deepseek and 380ms openai
    finally:
        app.dependency_overrides.clear()

def test_automatic_failover():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Set deepseek provider status offline
        res = client.post("/api/v1/model-hub/providers/status", json={
            "provider_name": "deepseek",
            "status": "offline"
        })
        assert res.status_code == 200
        
        # Now try to route to text with cost strategy (primary was deepseek-chat)
        res = client.post("/api/v1/model-hub/route/optimize", json={
            "capability": "text",
            "strategy": "cost",
            "prompt": "Trigger failover"
        })
        assert res.status_code == 200
        # Should route to healthy gemini-1.5-pro fallback model
        assert res.json()["routed_model_id"] == "gemini-1.5-pro"
        assert any("offline" in log for log in res.json()["fallback_logs"])
    finally:
        app.dependency_overrides.clear()

def test_health_check_and_benchmarks():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Health check
        res = client.post("/api/v1/model-hub/providers/health-check")
        assert res.status_code == 200
        assert res.json()["health_check_completed"] is True
        
        # Benchmarks run
        res = client.post("/api/v1/model-hub/benchmark/run")
        assert res.status_code == 200
        assert len(res.json()["benchmarks"]) == 8
    finally:
        app.dependency_overrides.clear()
