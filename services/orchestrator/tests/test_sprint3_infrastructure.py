import pytest
import uuid
import os
import io
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# 1. AUTH & DB MOCK FIXTURES
# ─────────────────────────────────────────────────────────────────

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), role="editor")

@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    db.delete = AsyncMock()
    
    # Store dynamic mock instances in-memory to simulate database state updates
    state = {
        "quota": None,
        "nodes": [],
        "assets": [],
        "snapshots": [],
        "subtitle": models.Subtitle(
            id=uuid.UUID("33333333-3333-3333-3333-333333333333"),
            video_clip_id=uuid.UUID("44444444-4444-4444-4444-444444444444"),
            srt_content="Original Subtitle Line",
            vtt_content=None
        )
    }

    async def mock_execute(query):
        mock_result = MagicMock()
        query_str = str(query).lower()
        
        from datetime import datetime
        now = datetime.utcnow()
        if "workspace_quotas" in query_str:
            if not state["quota"]:
                state["quota"] = models.WorkspaceQuota(
                    workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                    storage_limit_bytes=1000, # Mock small quota (1000 bytes) for testing quota limit trigger
                    storage_used_bytes=0
                )
            mock_result.scalars.return_value.first.return_value = state["quota"]
            
        elif "storage_nodes" in query_str:
            # Check if details query or list
            if "where" in query_str and "id =" in query_str:
                mock_result.scalars.return_value.first.return_value = models.StorageNode(
                    id=uuid.UUID("77777777-7777-7777-7777-777777777777"),
                    workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                    name="test_video.mp4",
                    type="file",
                    file_size_bytes=100
                )
            else:
                mock_result.scalars.return_value.all.return_value = state["nodes"]
                
        elif "asset_metadata" in query_str:
            if "id =" in query_str or "where" in query_str:
                mock_result.scalars.return_value.first.return_value = models.AssetMetadata(
                    id=uuid.UUID("88888888-8888-8888-8888-888888888888"),
                    storage_node_id=uuid.UUID("77777777-7777-7777-7777-777777777777"),
                    updated_at=now
                )
            else:
                mock_result.scalars.return_value.all.return_value = state["assets"]
                
        elif "version_snapshots" in query_str:
            mock_result.scalars.return_value.all.return_value = state["snapshots"]
            mock_result.scalars.return_value.first.return_value = (
                state["snapshots"][-1] if state["snapshots"] else None
            )
                
        elif "subtitles" in query_str:
            mock_result.scalars.return_value.first.return_value = state["subtitle"]
            mock_result.scalars.return_value.all.return_value = [state["subtitle"]]
            
        elif "projects" in query_str:
            # Return search results for Projects
            mock_result.scalars.return_value.all.return_value = [
                models.Project(
                    id=uuid.UUID("99999999-9999-9999-9999-999999999999"),
                    workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                    name="Project Alpha",
                    description="Xianxia Movie Project"
                )
            ]
        elif "glossary" in query_str or "entries" in query_str:
            # Return search results for Glossary
            mock_result.scalars.return_value.all.return_value = [
                models.GlossaryEntry(
                    id=uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"),
                    source_text="苏辰",
                    target_text="Tô Thần"
                )
            ]
        return mock_result

    db.execute = mock_execute
    
    # Save newly added items to state
    def mock_add(instance):
        if isinstance(instance, models.StorageNode):
            state["nodes"].append(instance)
        elif isinstance(instance, models.AssetMetadata):
            state["assets"].append(instance)
        elif isinstance(instance, models.VersionSnapshot):
            state["snapshots"].append(instance)

    db.add = mock_add
    return db


# ─────────────────────────────────────────────────────────────────
# 2. SPRINT 3 INTEGRATION TESTS
# ─────────────────────────────────────────────────────────────────

def test_api_storage_quota_checks(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    
    try:
        # A. Fetch default quota details
        res_quota = client.get(f"/api/v1/storage/quota?workspace_id={ws_id}")
        assert res_quota.status_code == 200
        assert res_quota.json()["storage_limit_bytes"] == 1000

        # B. Create virtual folder (Folder size is 0, should succeed)
        payload_folder = {
            "workspace_id": ws_id,
            "name": "Raw Footage",
            "type": "folder"
        }
        res_folder = client.post("/api/v1/storage/nodes", json=payload_folder)
        assert res_folder.status_code == 201

        # C. Create virtual file within limits
        payload_file_ok = {
            "workspace_id": ws_id,
            "name": "small_audio.wav",
            "type": "file",
            "file_size_bytes": 400
        }
        res_file_ok = client.post("/api/v1/storage/nodes", json=payload_file_ok)
        assert res_file_ok.status_code == 201

        # D. Create file exceeding quota (400 + 700 = 1100 > 1000 limit)
        payload_file_excess = {
            "workspace_id": ws_id,
            "name": "large_video.mp4",
            "type": "file",
            "file_size_bytes": 700
        }
        res_file_excess = client.post("/api/v1/storage/nodes", json=payload_file_excess)
        assert res_file_excess.status_code == 400
        assert "quota exceeded" in res_file_excess.json()["message"].lower()
        
    finally:
        app.dependency_overrides.clear()


def test_api_chunked_upload_and_merge(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    flow_id = str(uuid.uuid4())
    
    try:
        # Upload chunk 0
        chunk_data_0 = io.BytesIO(b"Hello ")
        payload_0 = {
            "flow_identifier": flow_id,
            "chunk_index": 0,
            "total_chunks": 2,
            "workspace_id": ws_id,
            "filename": "test_chunk.txt"
        }
        res_0 = client.post(
            "/api/v1/storage/upload/chunk",
            data=payload_0,
            files={"chunk": ("chunk_0", chunk_data_0, "application/octet-stream")}
        )
        assert res_0.status_code == 200
        assert res_0.json()["status"] == "uploading"

        # Upload chunk 1 (final merge)
        chunk_data_1 = io.BytesIO(b"World!")
        payload_1 = {
            "flow_identifier": flow_id,
            "chunk_index": 1,
            "total_chunks": 2,
            "workspace_id": ws_id,
            "filename": "test_chunk.txt"
        }
        res_1 = client.post(
            "/api/v1/storage/upload/chunk",
            data=payload_1,
            files={"chunk": ("chunk_1", chunk_data_1, "application/octet-stream")}
        )
        assert res_1.status_code == 200
        assert res_1.json()["status"] == "completed"
        
        # Verify file size of merged output (12 bytes)
        assert res_1.json()["file_size"] == 12
    finally:
        app.dependency_overrides.clear()


def test_api_asset_tagging_and_filtering(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    node_id = "77777777-7777-7777-7777-777777777777"
    
    try:
        # A. Register metadata tags
        payload = {
            "storage_node_id": node_id,
            "tags": "vfx,final,donghua",
            "duration_seconds": 12.5,
            "resolution": "1920x1080"
        }
        res_create = client.post("/api/v1/assets", json=payload)
        assert res_create.status_code == 201
        assert res_create.json()["tags"] == "vfx,final,donghua"

        # B. List assets matching tag query
        res_list = client.get(f"/api/v1/assets?workspace_id={ws_id}&tag=final")
        assert res_list.status_code == 200

        # C. Delete asset metadata
        asset_id = res_create.json()["id"]
        res_del = client.delete(f"/api/v1/assets/{asset_id}")
        assert res_del.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_api_global_search_cross_entities(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    
    try:
        res = client.get(f"/api/v1/search?workspace_id={ws_id}&q=苏辰")
        assert res.status_code == 200
        data = res.json()
        assert data["query"] == "苏辰"
        
        # Verify cross entity list includes project and glossary matchers
        results = data["results"]
        assert len(results) > 0
        assert any(item["type"] == "project" for item in results)
        assert any(item["type"] == "glossary" for item in results)
    finally:
        app.dependency_overrides.clear()


def test_api_versions_snapshots_lifecycle(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    sub_id = "33333333-3333-3333-3333-333333333333"
    
    try:
        # A. Create snapshot version 1
        payload = {
            "entity_type": "subtitle",
            "entity_id": sub_id,
            "content_snapshot": "Tô Thần đã đi tới Tu Chân Giới."
        }
        res_snap = client.post("/api/v1/versions", json=payload)
        assert res_snap.status_code == 201
        assert res_snap.json()["version_number"] == 1

        # B. List snapshots
        res_list = client.get(f"/api/v1/versions?entity_type=subtitle&entity_id={sub_id}")
        assert res_list.status_code == 200
        assert len(res_list.json()) > 0

        # C. Restore to version snapshot
        snap_id = res_snap.json()["id"]
        res_restore = client.post(f"/api/v1/versions/{snap_id}/restore")
        assert res_restore.status_code == 200
        assert "Successfully restored" in res_restore.json()["message"]
    finally:
        app.dependency_overrides.clear()
