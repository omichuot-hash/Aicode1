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

def test_scene_composer_operations():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    scene_uuid = uuid.uuid4()
    mock_scene = models.Scene(id=scene_uuid, project_id=uuid.uuid4(), scene_number=1, title="INT. LAB")
    
    from datetime import datetime
    mock_comp = models.SceneComposition(
        id=str(uuid.uuid4()),
        scene_id=str(scene_uuid),
        camera_preset="Cinematic Close Up",
        lighting_preset="High-Key Daylight",
        mood_preset="Dramatic Utopian",
        environment_preset="Sci-Fi Spaceport",
        timeline_items=[],
        version=1,
        created_at=datetime.utcnow()
    )
    
    # Setup database query mocks
    mock_res_scene = MagicMock()
    mock_res_scene.scalars.return_value.first.return_value = mock_scene
    
    mock_res_comp = MagicMock()
    mock_res_comp.scalars.return_value.first.return_value = mock_comp
    
    mock_db.execute.side_effect = [mock_res_scene, mock_res_comp, mock_res_comp, mock_res_comp, mock_res_comp]
    
    async def mock_refresh(obj):
        obj.id = str(uuid.uuid4())
        obj.scene_id = str(obj.scene_id)
        obj.created_at = datetime.utcnow()
        
    mock_db.refresh.side_effect = mock_refresh
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Test get scene composition
        res_get = client.get(f"/api/v1/composer/scene/{scene_uuid}")
        assert res_get.status_code == 200
        data = res_get.json()
        assert data["camera_preset"] == "Cinematic Close Up"
        assert data["mood_preset"] == "Dramatic Utopian"
        
        # 2. Test update composition presets
        payload = {
            "camera_preset": "Wide Anamorphic Lens",
            "timeline_items": [
                {"id": "cue_01", "type": "storyboard", "content": "Flash warning panel", "duration": 4.5}
            ]
        }
        res_put = client.put(f"/api/v1/composer/{data['id']}", json=payload)
        assert res_put.status_code == 200
        assert res_put.json()["version"] == 2
        
        # 3. Test validation check scan run
        res_val = client.post(f"/api/v1/composer/{data['id']}/validate")
        assert res_val.status_code == 200
        assert "status" in res_val.json()
        
        # 4. Test AI Director summary trigger
        res_sum = client.post(f"/api/v1/composer/{data['id']}/ai-summary")
        assert res_sum.status_code == 200
        assert "summary" in res_sum.json()
        
    finally:
        app.dependency_overrides.clear()
