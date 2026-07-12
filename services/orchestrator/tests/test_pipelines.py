import pytest
import uuid
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.database import get_db
from services.orchestrator import models

def _auth_override():
    return models.User(id="user_test", email="admin@filmai.com", role="Owner")

def test_pipeline_dashboard_enterprise_operations():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    proj_uuid = uuid.uuid4()
    mock_project = models.Project(id=proj_uuid, name="Pipeline Test Project", description="Testing dashboard")
    
    mock_res_proj = MagicMock()
    mock_res_proj.scalars.return_value.first.return_value = mock_project
    mock_db.execute.side_effect = [mock_res_proj]
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Fetch or initialize production pipeline DAG
        res_get = client.get(f"/api/v1/pipelines/project/{proj_uuid}")
        assert res_get.status_code == 200
        data = res_get.json()
        assert len(data["steps"]) == 11
        assert data["current_step"] == "Render"
        
        # 2. Trigger pipeline run simulation
        res_run = client.post(f"/api/v1/pipelines/{data['id']}/run")
        assert res_run.status_code == 200
        assert res_run.json()["progress"] == 100.0
        
        # 3. Trigger retry simulation
        res_retry = client.post(f"/api/v1/pipelines/{data['id']}/retry")
        assert res_retry.status_code == 200
        assert res_retry.json()["status"] == "running"
        
        # 4. Trigger resume simulation
        res_resume = client.post(f"/api/v1/pipelines/{data['id']}/resume")
        assert res_resume.status_code == 200
        assert res_resume.json()["status"] == "running"
        
    finally:
        app.dependency_overrides.clear()
