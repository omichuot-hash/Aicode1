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

def _setup_mock_db(mock_db: AsyncMock, project: models.Project, membership: models.WorkspaceMember, assets: list):
    def _execute_mock(query):
        res = MagicMock()
        q_str = str(query)
        if "projects" in q_str:
            res.scalars.return_value.first.return_value = project
        elif "workspace_members" in q_str:
            res.scalars.return_value.first.return_value = membership
        elif "media_assets" in q_str:
            res.scalars.return_value.all.return_value = assets
            res.scalars.return_value.first.return_value = assets[0] if assets else None
        return res

    mock_db.execute.side_effect = _execute_mock
    mock_db.commit = AsyncMock()
    
    # Synchronous add mock
    mock_db.add = MagicMock()
    
    # Asynchronous refresh mock populates default parameters
    async def mock_refresh(obj):
        if isinstance(obj, models.MediaAsset):
            obj.id = str(uuid.uuid4())
            obj.created_at = datetime.utcnow()
            
    mock_db.refresh.side_effect = mock_refresh

def test_create_and_list_assets():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_project = models.Project(id="project_test", workspace_id="workspace_test", name="SciFi Scene")
    mock_membership = models.WorkspaceMember(workspace_id="workspace_test", user_id="user_test", role="editor")
    
    mock_asset = models.MediaAsset(
        id="asset_test",
        project_id="project_test",
        file_url="http://s3.local/clips/shot1.mp4",
        file_type="video",
        filename="shot1.mp4",
        duration_seconds=5.5,
        created_at=datetime.utcnow()
    )
    
    _setup_mock_db(mock_db, mock_project, mock_membership, [mock_asset])
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Test POST /projects/{id}/assets
        payload = {
            "file_url": "http://s3.local/clips/shot1.mp4",
            "file_type": "video",
            "filename": "shot1.mp4",
            "duration_seconds": 5.5
        }
        res_post = client.post("/api/v1/projects/project_test/assets", json=payload)
        assert res_post.status_code == 201
        data_post = res_post.json()
        assert data_post["filename"] == "shot1.mp4"
        assert data_post["file_type"] == "video"
        assert data_post["id"] is not None

        # 2. Test GET /projects/{id}/assets
        res_get = client.get("/api/v1/projects/project_test/assets?file_type=video")
        assert res_get.status_code == 200
        data_get = res_get.json()
        assert len(data_get) == 1
        assert data_get[0]["id"] == "asset_test"
    finally:
        app.dependency_overrides.clear()
