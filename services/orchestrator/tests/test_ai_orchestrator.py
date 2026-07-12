import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure.ai_orchestrator import ai_orchestrator_platform

def _user_override():
    return models.User(
        id="user_test_orch",
        email="orchtester@filmai.com",
        role="Admin"
    )

def setup_function():
    """Reset mutable in-memory state between tests."""
    ai_orchestrator_platform.queue.tasks.clear()
    ai_orchestrator_platform.queue.metrics = {
        "enqueued_total": 0,
        "completed_total": 0,
        "failed_total": 0,
        "dlq_total": 0
    }
    ai_orchestrator_platform.knowledge_base.documents = [
        {
            "id": "doc_cinematic_rules",
            "filename": "Cinematic_Framing_Rules.txt",
            "content": "Rule 1: Always align cameras to the golden ratio. Rule 2: Keep character dialogues balanced under 45 characters per line.",
            "registered_at": "2026-07-01T00:00:00Z"
        }
    ]
    ai_orchestrator_platform.scheduler.scheduled_jobs = [
        {
            "job_id": "job_daily_audit",
            "name": "Daily Subtitle Integrity Audit",
            "cron_expression": "0 2 * * *",
            "target_agent": "subtitle_supervisor",
            "status": "scheduled",
            "last_run": "2026-07-05T02:00:00Z"
        },
        {
            "job_id": "job_hourly_sync",
            "name": "Hourly Media Index Sync",
            "cron_expression": "0 * * * *",
            "target_agent": "asset_supervisor",
            "status": "scheduled",
            "last_run": "2026-07-05T18:00:00Z"
        }
    ]
    ai_orchestrator_platform.model_router.optimization_weight = 0.5

def test_get_agents_registry():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/orchestration/agents")
        assert res.status_code == 200
        data = res.json()
        assert data["count"] >= 6
        roles = [a["role"] for a in data["agents"]]
        assert "director" in roles
        assert "producer" in roles
        assert "screenwriter" in roles
        assert "subtitle_supervisor" in roles
        assert "voice_supervisor" in roles
        assert "asset_supervisor" in roles
    finally:
        app.dependency_overrides.clear()

def test_get_prompts_library():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/orchestration/prompts")
        assert res.status_code == 200
        data = res.json()
        assert "library" in data
        assert "intent_mappings" in data
        assert "director" in data["library"]
    finally:
        app.dependency_overrides.clear()

def test_route_prompt_intent():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Script intent
        res = client.post("/api/v1/orchestration/prompts/route", json={"prompt": "Write a funny screenplay scene dialogue"})
        assert res.status_code == 200
        data = res.json()
        assert data["resolved_intent"] == "screenwriter"
        
        # Audio intent
        res = client.post("/api/v1/orchestration/prompts/route", json={"prompt": "Synthesize voice speech for character"})
        assert res.status_code == 200
        assert res.json()["resolved_intent"] == "voice_supervisor"
    finally:
        app.dependency_overrides.clear()

def test_model_rules_get_and_update():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Get
        res = client.get("/api/v1/orchestration/model-rules")
        assert res.status_code == 200
        assert res.json()["optimization_weight"] == 0.5
        
        # Update
        res = client.put("/api/v1/orchestration/model-rules", json={"optimization_weight": 0.8})
        assert res.status_code == 200
        assert res.json()["optimization_weight"] == 0.8
        
        # Verify routing rule
        res = client.get("/api/v1/orchestration/model-rules")
        assert res.json()["optimization_weight"] == 0.8
    finally:
        app.dependency_overrides.clear()

def test_context_memory():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/orchestration/memory/default_proj")
        assert res.status_code == 200
        data = res.json()
        assert data["project_id"] == "default_proj"
        assert "l2_project_scoped" in data
        assert "l3_persistent" in data
        assert "compiled_context" in data
    finally:
        app.dependency_overrides.clear()

def test_knowledge_base():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res = client.get("/api/v1/orchestration/knowledge-base")
        assert res.status_code == 200
        assert res.json()["count"] == 1
        
        # Ground doc
        res = client.post("/api/v1/orchestration/knowledge-base/ground", json={
            "filename": "Screenplay_Format_Standards.txt",
            "content": "Standard screenplay contains sluglines, direction and dialogue rules."
        })
        assert res.status_code == 201
        assert res.json()["status"] == "grounded"
        
        # Verify list updated
        res = client.get("/api/v1/orchestration/knowledge-base")
        assert res.json()["count"] == 2
    finally:
        app.dependency_overrides.clear()

def test_cron_scheduler():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # List
        res = client.get("/api/v1/orchestration/scheduler/jobs")
        assert res.status_code == 200
        assert res.json()["count"] == 2
        
        # Add cron job
        res = client.post("/api/v1/orchestration/scheduler/jobs", json={
            "name": "Sync project directories weekly",
            "cron_expression": "0 0 * * 0",
            "target_agent": "asset_supervisor"
        })
        assert res.status_code == 201
        assert res.json()["status"] == "scheduled"
        
        # Verify count
        res = client.get("/api/v1/orchestration/scheduler/jobs")
        assert res.json()["count"] == 3
    finally:
        app.dependency_overrides.clear()

def test_background_task_queue():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Trigger
        res = client.post("/api/v1/orchestration/queue/trigger", json={
            "project_id": "default_proj",
            "prompt": "Synthesize narrative speech timelines",
            "priority": "high"
        })
        assert res.status_code == 202
        assert res.json()["status"] == "queued"
        
        # Verify tasks enqueued in queue list
        res = client.get("/api/v1/orchestration/queue/tasks")
        assert res.status_code == 200
        assert len(res.json()["tasks"]) == 1
        assert res.json()["metrics"]["enqueued_total"] == 1
    finally:
        app.dependency_overrides.clear()

def test_orchestration_dashboard_kpis():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/orchestration/dashboard")
        assert res.status_code == 200
        data = res.json()
        assert "kpis" in data
        assert data["kpis"]["registered_agents_count"] == 6
    finally:
        app.dependency_overrides.clear()
