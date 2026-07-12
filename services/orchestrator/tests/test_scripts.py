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

def _setup_mock_db(mock_db: AsyncMock, project: models.Project, membership: models.WorkspaceMember, screenplay: models.Screenplay, versions: list = None, comments: list = None):
    def _execute_mock(query):
        res = MagicMock()
        q_str = str(query)
        if "projects" in q_str:
            res.scalars.return_value.first.return_value = project
        elif "workspace_members" in q_str:
            res.scalars.return_value.first.return_value = membership
        elif "screenplays" in q_str:
            res.scalars.return_value.first.return_value = screenplay
        elif "screenplay_versions" in q_str:
            res.scalars.return_value.all.return_value = versions or []
        elif "screenplay_comments" in q_str:
            res.scalars.return_value.all.return_value = comments or []
        return res

    mock_db.execute.side_effect = _execute_mock
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    async def mock_refresh(obj):
        if hasattr(obj, "id") and not obj.id:
            obj.id = str(uuid.uuid4())
        if hasattr(obj, "created_at") and not obj.created_at:
            obj.created_at = datetime.utcnow()
        if hasattr(obj, "updated_at") and not obj.updated_at:
            obj.updated_at = datetime.utcnow()
            
    mock_db.refresh.side_effect = mock_refresh

def test_get_project_screenplay_auto_initializes():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_project = models.Project(id="project_test", workspace_id="workspace_test", name="Cyberpunk Scene")
    mock_membership = models.WorkspaceMember(workspace_id="workspace_test", user_id="user_test", role="editor")
    
    _setup_mock_db(mock_db, mock_project, mock_membership, None)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        res = client.get("/api/v1/projects/project_test/screenplay")
        assert res.status_code == 200
        data = res.json()
        assert "UNTITLED SCENE" in data["fountain_content"]
        assert data["version"] == 1
    finally:
        app.dependency_overrides.clear()

def test_save_screenplay_draft():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_project = models.Project(id="project_test", workspace_id="workspace_test", name="SciFi Scene")
    mock_membership = models.WorkspaceMember(workspace_id="workspace_test", user_id="user_test", role="editor")
    mock_screenplay = models.Screenplay(
        id="screenplay_test",
        project_id="project_test",
        fountain_content="Old Fountain Content",
        version=2
    )
    _setup_mock_db(mock_db, mock_project, mock_membership, mock_screenplay)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        payload = {
            "fountain_content": "New Screenplay text here.",
            "version_description": "Manual draft backup logs"
        }
        res = client.post("/api/v1/screenplays/screenplay_test/save", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert data["fountain_content"] == "New Screenplay text here."
        assert data["version"] == 3
    finally:
        app.dependency_overrides.clear()

def test_ai_rewrite_assistance():
    client = TestClient(app)
    mock_db = AsyncMock()
    mock_screenplay = models.Screenplay(id="screenplay_test", project_id="project_test")
    _setup_mock_db(mock_db, None, None, mock_screenplay)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        payload = {
            "action": "rewrite",
            "target_text": "Zephyr is walking",
            "tone_profile": "tense"
        }
        res = client.post("/api/v1/screenplays/screenplay_test/ai-action", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert "Suggested rewrite" in data["suggested_text"]
    finally:
        app.dependency_overrides.clear()

def test_add_and_list_comments():
    client = TestClient(app)
    mock_db = AsyncMock()
    mock_screenplay = models.Screenplay(id="screenplay_test", project_id="project_test")
    
    mock_comment = models.ScreenplayComment(
        id="comment_test",
        screenplay_id="screenplay_test",
        user_id="user_test",
        line_number=12,
        comment_text="Review this dialogue pacing.",
        created_at=datetime.utcnow()
    )
    _setup_mock_db(mock_db, None, None, mock_screenplay, comments=[mock_comment])
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # Create comment
        payload = {
            "line_number": 12,
            "comment_text": "Review this dialogue pacing."
        }
        res_create = client.post("/api/v1/screenplays/screenplay_test/comments", json=payload)
        assert res_create.status_code == 201
        
        # List comments
        res_list = client.get("/api/v1/screenplays/screenplay_test/comments")
        assert res_list.status_code == 200
        data = res_list.json()
        assert len(data) == 1
        assert data[0]["comment_text"] == "Review this dialogue pacing."
        assert data[0]["line_number"] == 12
    finally:
        app.dependency_overrides.clear()
