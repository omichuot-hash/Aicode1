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

def test_character_creation_and_prompt_generation():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    # Mock database project and workspace lookups
    proj_uuid = uuid.uuid4()
    mock_project = models.Project(id=str(proj_uuid), workspace_id="workspace_test")
    
    from datetime import datetime
    mock_char = models.Character(
        id=str(uuid.uuid4()),
        project_id=str(proj_uuid),
        name="Zephyr",
        gender="male",
        description="A pilot wearing an orange vest.",
        character_metadata={
            "tags": ["protagonist", "primary"],
            "pose_library": ["standing", "sitting"],
            "expression_library": ["happy", "intense"],
            "outfit_library": ["default flight vest"],
            "consistency_score": 96
        },
        created_at=datetime.utcnow()
    )
    
    # Setup database query mocks
    mock_res_project = MagicMock()
    mock_res_project.scalars.return_value.first.return_value = mock_project
    
    mock_res_char = MagicMock()
    mock_res_char.scalars.return_value.first.return_value = mock_char
    mock_res_char.scalars.return_value.all.return_value = [mock_char]
    
    # Chain DB execution calls
    mock_db.execute.side_effect = [mock_res_project, mock_res_char, mock_res_char, mock_res_char]
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    async def mock_refresh(obj):
        if not getattr(obj, "id", None):
            obj.id = str(uuid.uuid4())
        if hasattr(obj, "project_id"):
            obj.project_id = str(obj.project_id)
        if hasattr(obj, "id"):
            obj.id = str(obj.id)
        from datetime import datetime
        obj.created_at = datetime.utcnow()
        
    mock_db.refresh.side_effect = mock_refresh
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Test create character
        payload = {
            "project_id": str(proj_uuid),
            "name": "Zephyr",
            "gender": "male",
            "description": "A pilot wearing an orange vest."
        }
        res_create = client.post("/api/v1/characters", json=payload)
        assert res_create.status_code == 201
        data = res_create.json()
        assert data["name"] == "Zephyr"
        
        # 2. Test list characters for project
        res_list = client.get(f"/api/v1/characters/project/{proj_uuid}")
        assert res_list.status_code == 200
        assert len(res_list.json()) == 1
        
        # 3. Test compile prompt
        prompt_payload = {
            "pose": "standing",
            "expression": "happy",
            "outfit": "default flight vest"
        }
        res_prompt = client.post(f"/api/v1/characters/{mock_char.id}/generate-prompt", json=prompt_payload)
        assert res_prompt.status_code == 200
        prompt_data = res_prompt.json()
        assert "Zephyr" in prompt_data["compiled_prompt"]
        assert "standing" in prompt_data["compiled_prompt"]
        assert "happy" in prompt_data["compiled_prompt"]
        assert "default flight vest" in prompt_data["compiled_prompt"]
        
    finally:
        app.dependency_overrides.clear()
