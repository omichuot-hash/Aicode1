import pytest
import uuid
from datetime import datetime
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.database import get_db
from services.orchestrator import models

def _auth_override():
    return models.User(id="user_test", role="editor")

def _setup_mock_db(mock_db: AsyncMock, project: models.Project, membership: models.WorkspaceMember):
    def _execute_mock(query):
        res = MagicMock()
        q_str = str(query)
        if "projects" in q_str:
            res.scalars.return_value.first.return_value = project
        elif "workspace_members" in q_str:
            res.scalars.return_value.first.return_value = membership
        return res

    mock_db.execute.side_effect = _execute_mock
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    async def mock_refresh(obj):
        if isinstance(obj, models.MediaAsset):
            obj.id = str(uuid.uuid4())
            obj.created_at = datetime.utcnow()
            
    mock_db.refresh.side_effect = mock_refresh

def test_generate_storyboard_image_success():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_project = models.Project(id="project_test", workspace_id="workspace_test", name="Cyberpunk Scene")
    mock_membership = models.WorkspaceMember(workspace_id="workspace_test", user_id="user_test", role="editor")
    
    _setup_mock_db(mock_db, mock_project, mock_membership)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        payload = {
            "prompt": "Cinematic shot of neon helmet",
            "negative_prompt": "blurry",
            "seed": 987654,
            "aspect_ratio": "16:9"
        }
        res = client.post("/api/v1/projects/project_test/storyboard/generate", json=payload)
        assert res.status_code == 201
        
        data = res.json()
        assert data["file_type"] == "image"
        assert data["filename"] == "Cinematic shot of neon helmet"
        assert data["seed"] == 987654
        assert "storyboard_" in data["file_url"]
        
    finally:
        app.dependency_overrides.clear()

def test_generate_storyboard_forbidden_role():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_project = models.Project(id="project_test", workspace_id="workspace_test", name="Cyberpunk Scene")
    mock_membership = models.WorkspaceMember(workspace_id="workspace_test", user_id="user_test", role="Reviewer")
    
    _setup_mock_db(mock_db, mock_project, mock_membership)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        payload = {
            "prompt": "Failing prompt reviewer role",
            "seed": 123
        }
        res = client.post("/api/v1/projects/project_test/storyboard/generate", json=payload)
        # Insufficient privileges for Reviewer role triggers 403 Forbidden
        assert res.status_code == 403
        
    finally:
        app.dependency_overrides.clear()
