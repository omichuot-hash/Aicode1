import pytest
import asyncio
import uuid
import hashlib
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.infrastructure.director import DirectorEngine
from services.orchestrator import models
from services.orchestrator.routes.director import director_engine

def _user_override():
    return models.User(id="user_test", email="director_test@filmai.com", role="Director")

@pytest.mark.asyncio
async def test_director_task_planning():
    director = DirectorEngine()
    
    # Simple screenplay generation request
    plan_simple = director.generate_task_plan("Write a screenplay draft")
    assert "screenplay_write" in plan_simple
    assert "storyboard_generate" not in plan_simple
    
    # Extended request requiring storyboards, voice synthesis, and video render overlays
    plan_complex = director.generate_task_plan("Write a script, generate storyboards, render voice tracks, and export preview video")
    assert "screenplay_write" in plan_complex
    assert "storyboard_generate" in plan_complex
    assert "synthesize_voice" in plan_complex
    assert "composite_render" in plan_complex
    assert "subtitle_qa_checks" in plan_complex
    
    # Confirm correct topological dependencies setup
    assert plan_complex["composite_render"] == ["screenplay_write", "storyboard_generate", "synthesize_voice"]
    assert plan_complex["subtitle_qa_checks"] == ["composite_render"]

@pytest.mark.asyncio
async def test_director_agent_scheduling_and_memory():
    mock_db = AsyncMock()
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    director = DirectorEngine()
    
    plan = {
        "screenplay_write": [],
        "storyboard_generate": ["screenplay_write"]
    }
    
    workflow_id = str(uuid.uuid4())
    project_id = str(uuid.uuid4())
    
    status = await director.execute_plan(
        project_id=project_id,
        workflow_id=workflow_id,
        plan=plan,
        db=mock_db
    )
    
    assert status == "completed"
    # Verify shared context memory has entries from both steps
    assert "screenplay_write" in director.shared_context
    assert "storyboard_generate" in director.shared_context
    # Verify conversation history was logged
    assert mock_db.add.called is True

@pytest.mark.asyncio
async def test_director_cancellation_and_resume():
    mock_db = AsyncMock()
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    director = DirectorEngine()
    
    plan = {
        "screenplay_write": [],
        "storyboard_generate": ["screenplay_write"],
        "composite_render": ["storyboard_generate"]
    }
    
    workflow_id = str(uuid.uuid4())
    project_id = str(uuid.uuid4())
    
    # Setup subscriber to trigger cancellation immediately after the first step starts
    def cancel_on_event(wf_id, event_type, data):
        if event_type == "step_complete" and data.get("step") == "screenplay_write":
             director.cancel_workflow(wf_id)
             
    director.subscribe_events(cancel_on_event)
    
    status = await director.execute_plan(
        project_id=project_id,
        workflow_id=workflow_id,
        plan=plan,
        db=mock_db
    )
    
    assert status == "cancelled"
    assert "screenplay_write" in director.shared_context
    assert "storyboard_generate" not in director.shared_context
    
    # Now, test RESUME: resume using the saved memory context details
    status_resume = await director.execute_plan(
        project_id=project_id,
        workflow_id=workflow_id,
        plan=plan,
        db=mock_db,
        resume=True
    )
    
    assert status_resume == "completed"
    assert "storyboard_generate" in director.shared_context
    assert "composite_render" in director.shared_context

def test_api_director_estimate():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/director/planner/estimate", json={
            "prompt": "Write a screenplay and render a storyboard"
        })
        assert res.status_code == 200
        data = res.json()
        assert "plan" in data
        assert "estimation" in data
        assert "screenplay_write" in data["plan"]
        assert "storyboard_generate" in data["plan"]
        assert data["estimation"]["estimated_cost_usd"] > 0.0
    finally:
        app.dependency_overrides.clear()

def test_api_director_run_workflow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    from unittest.mock import patch
    with patch.object(director_engine, "execute_plan", return_value="completed") as mock_exec:
        try:
            proj_id = str(uuid.uuid4())
            res = client.post("/api/v1/director/run", json={
                "project_id": proj_id,
                "prompt": "Synthesize audio tracks"
            })
            assert res.status_code == 200
            data = res.json()
            assert data["status"] == "queued"
            assert "workflow_id" in data
            
            # Setup mock execution state results
            wf_id = data["workflow_id"]
            director_engine.execution_states[wf_id] = "completed"
            director_engine.workflow_costs[wf_id] = 1.50
            director_engine.workflow_logs[wf_id] = ["Step completed successfully"]
            
            # Test status check
            res_status = client.get(f"/api/v1/director/status/{wf_id}")
            assert res_status.status_code == 200
            assert res_status.json()["status"] == "completed"
            
            # Test monitor
            res_monitor = client.get("/api/v1/director/monitor")
            assert res_monitor.status_code == 200
            assert "vram" in res_monitor.json()
            assert "analytics" in res_monitor.json()
        finally:
            app.dependency_overrides.clear()
