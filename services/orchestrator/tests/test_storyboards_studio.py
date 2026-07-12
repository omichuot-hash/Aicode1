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

def test_storyboard_studio_creation_and_listing():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    proj_uuid = uuid.uuid4()
    mock_project = models.Project(id=proj_uuid, workspace_id="workspace_test")
    
    from datetime import datetime
    mock_frame = models.StoryboardFrame(
        id=str(uuid.uuid4()),
        project_id=str(proj_uuid),
        shot_number=1,
        prompt="Wide lens shot of futuristic launchpad.",
        camera_angle="wide shot",
        lens="35mm anamorphic",
        movement="static pan",
        lighting="cinematic golden hour",
        mood="neon cyberpunk",
        status="completed",
        version=1,
        created_at=datetime.utcnow()
    )
    
    # Setup database query mocks
    mock_res_project = MagicMock()
    mock_res_project.scalars.return_value.first.return_value = mock_project
    
    mock_res_frame = MagicMock()
    mock_res_frame.scalars.return_value.first.return_value = mock_frame
    mock_res_frame.scalars.return_value.all.return_value = [mock_frame]
    
    mock_db.execute.side_effect = [mock_res_project, mock_res_frame, mock_res_frame]
    
    async def mock_refresh(obj):
        obj.id = str(uuid.uuid4())
        obj.project_id = str(obj.project_id)
        obj.created_at = datetime.utcnow()
        
    mock_db.refresh.side_effect = mock_refresh
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Test create frame
        payload = {
            "project_id": str(proj_uuid),
            "shot_number": 1,
            "prompt": "Wide lens shot of futuristic launchpad.",
            "camera_angle": "wide shot",
            "lens": "35mm anamorphic",
            "movement": "static pan",
            "lighting": "cinematic golden hour",
            "mood": "neon cyberpunk"
        }
        res_create = client.post("/api/v1/storyboards", json=payload)
        assert res_create.status_code == 201
        data = res_create.json()
        assert data["prompt"] == "Wide lens shot of futuristic launchpad."
        assert data["lens"] == "35mm anamorphic"
        
        # 2. Test list project timeline frames
        res_list = client.get(f"/api/v1/storyboards/project/{proj_uuid}")
        assert res_list.status_code == 200
        assert len(res_list.json()) == 1
        
    finally:
        app.dependency_overrides.clear()
