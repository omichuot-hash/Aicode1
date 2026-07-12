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

def test_render_engine_enterprise_operations():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    scene_uuid = uuid.uuid4()
    mock_scene = models.Scene(id=scene_uuid, project_id=uuid.uuid4(), scene_number=1, title="Scene 1")
    
    mock_res_scene = MagicMock()
    mock_res_scene.scalars.return_value.first.return_value = mock_scene
    mock_db.execute.side_effect = [mock_res_scene]
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Trigger scene rendering with NVENC and YouTube profile
        payload = {
            "resolution": "1080p",
            "quality": "high",
            "format": "mp4",
            "profile": "youtube",
            "use_gpu": True,
            "parallel_threads": 4,
            "burn_subtitles": True,
            "enable_cache": True,
            "hardware_encoding": "nvenc"
        }
        res_post = client.post(f"/api/v1/scenes/{scene_uuid}/render", json=payload)
        assert res_post.status_code == 202
        job_data = res_post.json()
        assert job_data["status"] == "processing"
        
        # 2. Poll rendering progress and logs
        res_get = client.get(f"/api/v1/jobs/{job_data['job_id']}")
        assert res_get.status_code == 200
        assert len(res_get.json()["render_logs"]) > 0
        
        # 3. Retrieve active queue manager list
        res_queue = client.get("/api/v1/renders/queue")
        assert res_queue.status_code == 200
        assert len(res_queue.json()) >= 1
        
        # 4. Trigger rendering stress test (10 parallel jobs)
        res_stress = client.post("/api/v1/renders/stress-test")
        assert res_stress.status_code == 200
        assert res_stress.json()["triggered_jobs_count"] == 10
        
    finally:
        app.dependency_overrides.clear()
