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

def test_voice_studio_listing_and_batch_generation():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    mock_db.commit = AsyncMock()
    mock_db.add = MagicMock()
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # 1. Test listing provider voices catalog presets
        res_list = client.get("/api/v1/voices")
        assert res_list.status_code == 200
        voices = res_list.json()
        assert len(voices) >= 5
        assert any(v["provider"] == "fish_speech" for v in voices)
        assert any(v["provider"] == "cosy_voice" for v in voices)
        
        # 2. Test batch TTS generation
        payload = {
            "scene_id": str(uuid.uuid4()),
            "items": [
                {
                    "character_id": str(uuid.uuid4()),
                    "text": "Initiating startup sequence.",
                    "provider": "elevenlabs"
                },
                {
                    "character_id": str(uuid.uuid4()),
                    "text": "Boreas is ready.",
                    "provider": "fish_speech"
                }
            ]
        }
        res_batch = client.post("/api/v1/tts/batch-generate", json=payload)
        assert res_batch.status_code == 201
        data = res_batch.json()
        assert data["processed_count"] == 2
        assert len(data["tracks"]) == 2
        
    finally:
        app.dependency_overrides.clear()
