import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.routes import asset_intelligence

def _user_override():
    return models.User(id="user_test", email="asset_test@filmai.com", role="Editor")

def setup_function():
    # Reset registry to default mock states
    asset_intelligence.assets_registry = {
        "asset_clip_01": {
            "id": "asset_clip_01",
            "name": "golden_sunset_hills.mp4",
            "type": "video",
            "url": "/storage/assets/golden_sunset_hills.mp4",
            "tags": ["sunset", "outdoor", "hills", "cinematic"],
            "embedding_vector": [0.12, 0.85, -0.45, 0.3],
            "file_hash": "hash_val_abc",
            "version": 1,
            "usage_count": 5,
            "character_match": "Protagonist (Leo)",
            "voice_match": "None",
            "subtitle_match": "None",
            "scene_match": "Scene 1",
            "history": [{"version": 1, "timestamp": "2026-07-05T10:00:00Z", "action": "Uploaded"}]
        },
        "asset_clip_duplicate": {
            "id": "asset_clip_duplicate",
            "name": "golden_sunset_hills_copy.mp4",
            "type": "video",
            "url": "/storage/assets/golden_sunset_hills_copy.mp4",
            "tags": ["sunset", "outdoor"],
            "embedding_vector": [0.12, 0.85, -0.45, 0.3],
            "file_hash": "hash_val_abc",  # identical hash
            "version": 1,
            "usage_count": 0,
            "character_match": "Protagonist (Leo)",
            "voice_match": "None",
            "subtitle_match": "None",
            "scene_match": "Scene 1",
            "history": [{"version": 1, "timestamp": "2026-07-05T10:20:00Z", "action": "Uploaded"}]
        }
    }

def test_list_assets():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/asset-intelligence/assets")
        assert res.status_code == 200
        data = res.json()
        assert len(data["assets"]) == 2
        assert data["assets"][0]["id"] == "asset_clip_01"
    finally:
        app.dependency_overrides.clear()

def test_auto_tag_asset():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/asset-intelligence/assets/tag", json={
            "asset_id": "asset_clip_01"
        })
        assert res.status_code == 200
        assert "auto-intelligence-verified" in res.json()["tags"]
        assert res.json()["new_version"] == 2
    finally:
        app.dependency_overrides.clear()

def test_semantic_search():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.post("/api/v1/asset-intelligence/assets/search", json={
            "query": "sunset hills",
            "vector_search": False
        })
        assert res.status_code == 200
        results = res.json()["results"]
        assert len(results) == 2
        # golden_sunset_hills.mp4 has both tags/keywords so it should have a higher score
        assert results[0]["asset"]["id"] == "asset_clip_01"
        assert results[0]["similarity_score_pct"] == 100.0
    finally:
        app.dependency_overrides.clear()

def test_detect_duplicates():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        res = client.get("/api/v1/asset-intelligence/duplicates")
        assert res.status_code == 200
        data = res.json()
        assert data["count"] == 1
        assert data["duplicates"][0]["duplicate_asset_id"] == "asset_clip_duplicate"
    finally:
        app.dependency_overrides.clear()

def test_recommendations_and_analytics():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _user_override
    try:
        # Recommendations
        res_rec = client.post("/api/v1/asset-intelligence/recommendations", json={
            "context_prompt": "narration with a golden sunset"
        })
        assert res_rec.status_code == 200
        assert len(res_rec.json()["recommendations"]) > 0
        assert res_rec.json()["recommendations"][0]["recommendation_score"] == 95.0

        # Analytics
        res_an = client.get("/api/v1/asset-intelligence/analytics")
        assert res_an.status_code == 200
        assert res_an.json()["metrics"]["total_assets_registered"] == 2
        assert res_an.json()["metrics"]["total_scenes_uses"] == 5
    finally:
        app.dependency_overrides.clear()
