import pytest
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.infrastructure.tm_engine import tm_engine
from services.orchestrator.infrastructure.glossary_engine import glossary_engine
from services.orchestrator.infrastructure.lock_manager import lock_manager

def _auth_override():
    return models.User(id="user_test", role="editor")

def test_tm_add_and_match():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Add translation mapping
        res = client.post(
            "/api/v1/subtitles/sub_test/tm",
            json={
                "source_text": "Hello world",
                "target_text": "Hola mundo",
                "source_lang": "en",
                "target_lang": "es"
            }
        )
        assert res.status_code == 200
        assert res.json()["status"] == "success"

        # 2. Exact match check
        res = client.get(
            "/api/v1/subtitles/sub_test/tm/match?source_text=Hello world&source_lang=en&target_lang=es"
        )
        assert res.status_code == 200
        assert res.json()["match"] == "Hola mundo"
        assert res.json()["score"] == 1.0

        # 3. Fuzzy match check
        res = client.get(
            "/api/v1/subtitles/sub_test/tm/match?source_text=Hello worlds&source_lang=en&target_lang=es"
        )
        assert res.status_code == 200
        assert res.json()["match"] == "Hola mundo"
        assert res.json()["score"] >= 0.8

        # 4. Non-match check
        res = client.get(
            "/api/v1/subtitles/sub_test/tm/match?source_text=Goodbye&source_lang=en&target_lang=es"
        )
        assert res.status_code == 200
        assert res.json()["match"] is None
    finally:
        app.dependency_overrides.clear()

def test_glossary_add_and_get():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        # 1. Add glossary term mapping
        res = client.post(
            "/api/v1/subtitles/sub_test/glossary",
            json={
                "source_term": "Commander",
                "target_term": "Comandante",
                "source_lang": "en",
                "target_lang": "es"
            }
        )
        assert res.status_code == 200
        assert res.json()["status"] == "success"

        # 2. Get glossary terms mapping check
        res = client.get(
            "/api/v1/subtitles/sub_test/glossary?source_lang=en&target_lang=es"
        )
        assert res.status_code == 200
        assert res.json()["terms"]["Commander"] == "Comandante"

        # Verify dynamic glossary translation replacements
        applied = glossary_engine.apply_glossary("Commander Kevin sits.", "en", "es")
        assert "Comandante Kevin sits." in applied
    finally:
        app.dependency_overrides.clear()

@pytest.mark.anyio
async def test_card_lock_flow():
    client = TestClient(app)
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        lock_key = "lock:subtitles:sub_test:card:0"
        # Force clear any active locks to secure test environment state
        await lock_manager.release_lock(lock_key, "user_A")
        await lock_manager.release_lock(lock_key, "user_B")

        # 1. User A locks cue index 0
        res = client.post(
            "/api/v1/subtitles/sub_test/card/0/lock",
            json={"user_id": "user_A"}
        )
        assert res.status_code == 200
        assert res.json()["status"] == "locked"

        # 2. User B tries to lock cue index 0 -> Conflict (409)
        res = client.post(
            "/api/v1/subtitles/sub_test/card/0/lock",
            json={"user_id": "user_B"}
        )
        assert res.status_code == 409

        # 3. User B tries to unlock User A's lock -> Forbidden (403)
        res = client.post(
            "/api/v1/subtitles/sub_test/card/0/unlock",
            json={"user_id": "user_B"}
        )
        assert res.status_code == 403

        # 4. User A successfully unlocks cue index 0
        res = client.post(
            "/api/v1/subtitles/sub_test/card/0/unlock",
            json={"user_id": "user_A"}
        )
        assert res.status_code == 200
    finally:
        app.dependency_overrides.clear()
