import pytest
import uuid
import asyncio
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator import models
from services.orchestrator.chinese_vietnamese.queue_worker import PriorityQueueWorker

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# 1. AUTH & DB MOCK FIXTURES
# ─────────────────────────────────────────────────────────────────

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), role="editor")

@pytest.fixture
def mock_db_sprint4a():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    db.delete = AsyncMock()

    state = {
        "templates": [],
        "batches": [],
        "segments": []
    }

    async def mock_execute(query):
        mock_result = MagicMock()
        query_str = str(query).lower()

        if "workspace_members" in query_str:
            mock_result.scalars.return_value.first.return_value = models.WorkspaceMember(
                workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                user_id=uuid.UUID("11111111-1111-1111-1111-111111111111")
            )
        elif "prompt_templates" in query_str:
            if "where" in query_str and "id" in query_str:
                # Find by id
                val = state["templates"][0] if state["templates"] else models.PromptTemplate(
                    id=uuid.UUID("77777777-7777-7777-7777-777777777777"),
                    workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                    name="Donghua Translator",
                    category="donghua",
                    prompt_text="Translate this animation.",
                    version=1,
                    is_default=False,
                    is_active=True
                )
                mock_result.scalars.return_value.first.return_value = val
                mock_result.scalars.return_value.all.return_value = [val]
            else:
                mock_result.scalars.return_value.all.return_value = state["templates"]
                mock_result.scalars.return_value.first.return_value = state["templates"][0] if state["templates"] else None
                
        elif "translation_batches" in query_str:
            mock_result.scalars.return_value.first.return_value = (
                state["batches"][0] if state["batches"] else models.TranslationBatch(
                    id=uuid.UUID("88888888-8888-8888-8888-888888888888"),
                    job_id=uuid.UUID("99999999-9999-9999-9999-999999999999"),
                    status="running"
                )
            )
        return mock_result

    db.execute = mock_execute
    
    def mock_add(instance):
        from datetime import datetime
        now = datetime.utcnow()
        if isinstance(instance, models.PromptTemplate):
            instance.created_at = now
            instance.updated_at = now
            state["templates"].append(instance)
        elif isinstance(instance, models.TranslationBatch):
            instance.created_at = now
            state["batches"].append(instance)
            
    db.add = mock_add
    return db


# ─────────────────────────────────────────────────────────────────
# 2. SPRINT 4A UNIT & INTEGRATION TESTS
# ─────────────────────────────────────────────────────────────────

def test_api_prompt_library_crud_and_clone(mock_db_sprint4a):
    # conftest.py auto_clear_dependency_overrides ensures clean state before this test.
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db_sprint4a
    
    local_client = TestClient(app)
    ws_id = "22222222-2222-2222-2222-222222222222"
    
    try:
        # A. Create Prompt template
        payload_create = {
            "workspace_id": ws_id,
            "name": " Donghua Novel Prompt ",
            "category": "donghua",
            "prompt_text": "Please translate {text} keeping {tone} style.",
            "variables": ["text", "tone"]
        }
        res_create = local_client.post("/api/v1/prompt-library", json=payload_create)
        assert res_create.status_code == 201
        data = res_create.json()
        assert data["category"] == "donghua"
        assert "tone" in data["variables"]

        # B. List templates
        res_list = local_client.get(f"/api/v1/prompt-library?workspace_id={ws_id}")
        assert res_list.status_code == 200

        # C. Update template properties (Version increment)
        tmpl_id = data["id"]
        payload_update = {
            "name": "Updated Prompt Name",
            "is_default": True
        }
        res_update = local_client.patch(f"/api/v1/prompt-library/{tmpl_id}", json=payload_update)
        assert res_update.status_code == 200

        # D. Clone prompt template to another workspace
        target_ws = str(uuid.uuid4())
        res_clone = local_client.post(f"/api/v1/prompt-library/{tmpl_id}/clone?target_workspace_id={target_ws}")
        assert res_clone.status_code == 201

        # E. Delete template
        res_del = local_client.delete(f"/api/v1/prompt-library/{tmpl_id}")
        assert res_del.status_code == 200
        
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_priority_queue_sorting_order():
    """Verifies that items with higher priority number get popped first."""
    worker = PriorityQueueWorker(concurrency_limit=1)
    # We don't start the consumer loop to keep the queue intact
    
    ws_id = uuid.uuid4()
    batch_id = uuid.uuid4()
    
    # Enqueue low priority segment
    await worker.enqueue_segment(
        segment_id=uuid.uuid4(), batch_id=batch_id, priority=1,
        text="Low Priority Text", workspace_id=ws_id, provider="gemini"
    )
    # Enqueue high priority segment
    await worker.enqueue_segment(
        segment_id=uuid.uuid4(), batch_id=batch_id, priority=10,
        text="High Priority Text", workspace_id=ws_id, provider="gemini"
    )
    # Enqueue medium priority segment
    await worker.enqueue_segment(
        segment_id=uuid.uuid4(), batch_id=batch_id, priority=5,
        text="Medium Priority Text", workspace_id=ws_id, provider="gemini"
    )

    # Pop elements and verify priority order (10 -> 5 -> 1)
    val_1st, payload_1st = await worker.queue.get()
    assert payload_1st["text"] == "High Priority Text"

    val_2nd, payload_2nd = await worker.queue.get()
    assert payload_2nd["text"] == "Medium Priority Text"

    val_3rd, payload_3rd = await worker.queue.get()
    assert payload_3rd["text"] == "Low Priority Text"


def test_api_batch_pause_and_resume(mock_db_sprint4a):
    # conftest.py auto_clear_dependency_overrides ensures clean state before this test.
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db_sprint4a
    
    local_client = TestClient(app)
    batch_id = "88888888-8888-8888-8888-888888888888"
    
    try:
        # A. Pause batch
        res_pause = local_client.post(f"/api/v1/translation/pause?batch_id={batch_id}")
        assert res_pause.status_code == 200
        assert res_pause.json()["status"] == "PAUSED"

        # B. Resume batch
        res_resume = local_client.post(f"/api/v1/translation/resume?batch_id={batch_id}")
        assert res_resume.status_code == 200
        assert res_resume.json()["status"] == "RESUMED"

        # C. Cancel batch
        res_cancel = local_client.post(f"/api/v1/translation/cancel?batch_id={batch_id}")
        assert res_cancel.status_code == 200
        assert res_cancel.json()["status"] == "CANCELLED"
    finally:
        app.dependency_overrides.clear()
