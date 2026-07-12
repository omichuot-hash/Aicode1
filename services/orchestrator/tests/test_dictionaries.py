import pytest
from services.orchestrator.chinese_vietnamese import (
    lookup_cultivation, apply_cultivation_dict,
    lookup_relationship, apply_relationship_dict,
    lookup_place, apply_place_dict
)
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models
from unittest.mock import AsyncMock, MagicMock
import uuid

# ─────────────────────────────────────────────────────────────────
# 1. UNIT TESTS
# ─────────────────────────────────────────────────────────────────

def test_cultivation_lookup():
    assert lookup_cultivation("金丹") == "Kim Đan"
    assert lookup_cultivation("元婴") == "Nguyên Anh"
    assert lookup_cultivation("不存在的词") is None

def test_cultivation_apply():
    text = "他已经达到了元婴巅峰，手握一颗九转金丹。"
    expected = "他已经达到了Nguyên Anh巅峰，手握一颗Cửu Chuyển Kim Đan。"
    assert apply_cultivation_dict(text) == expected

def test_relationship_lookup():
    assert lookup_relationship("大师兄") == "Đại Sư Huynh"
    assert lookup_relationship("掌门") == "Chưởng Môn"

def test_relationship_apply():
    text = "拜见掌门，大师兄也在啊。"
    expected = "拜见Chưởng Môn，Đại Sư Huynh也在啊。"
    assert apply_relationship_dict(text) == expected

def test_place_lookup():
    assert lookup_place("昆仑山") == "Côn Lôn Sơn"
    assert lookup_place("天界") == "Thiên Giới"

def test_place_apply():
    text = "此去昆仑山，横跨天界与凡界。"
    expected = "此去Côn Lôn Sơn，横跨Thiên Giới与Phàm Giới。"
    assert apply_place_dict(text) == expected


# ─────────────────────────────────────────────────────────────────
# 2. INTEGRATION TESTS (API ENDPOINTS)
# ─────────────────────────────────────────────────────────────────

client = TestClient(app)

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), role="editor")

@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    
    async def mock_execute(query):
        mock_result = MagicMock()
        query_str = str(query).lower()
        if "workspace_members" in query_str:
            mock_result.scalars.return_value.first.return_value = models.WorkspaceMember(
                workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
                role="editor"
            )
        elif "name_dictionary" in query_str or "entries" in query_str:
            # First query might be duplicate check (we want it to return None)
            # Subsequent list query returns list of entries
            mock_result.scalars.return_value.first.return_value = None
            mock_result.scalars.return_value.all.return_value = [
                models.NameDictionaryEntry(
                    id=uuid.uuid4(),
                    workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                    source_name="林雷",
                    target_name="Lâm Lôi",
                    description="Nhân vật chính",
                    created_at=models.datetime.utcnow()
                )
            ]
        return mock_result

    db.execute = mock_execute
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    return db

def test_translate_text_api():
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        response = client.post(
            "/api/v1/dictionaries/translate-text?text=苏辰来到了昆仑山，拜见掌门。"
        )
        assert response.status_code == 200
        data = response.json()
        assert "Tô Thần" in data["translated"]
        assert "Côn Lôn Sơn" in data["translated"]
        assert "Chưởng Môn" in data["translated"]
    finally:
        app.dependency_overrides.clear()

def test_crud_names_api(mock_db):
    # Setup dependencies overrides
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    
    try:
        # Create Entry
        create_payload = {
            "source_name": "林雷",
            "target_name": "Lâm Lôi",
            "description": "Nhân vật chính"
        }
        res_create = client.post(
            f"/api/v1/dictionaries/names?workspace_id={ws_id}",
            json=create_payload
        )
        assert res_create.status_code == 201
        entry_data = res_create.json()
        assert entry_data["source_name"] == "林雷"
        assert entry_data["target_name"] == "Lâm Lôi"
        
        # List Entries Mock Return
        mock_list = MagicMock()
        mock_list.scalars.return_value.all.return_value = [
            models.NameDictionaryEntry(
                id=uuid.uuid4(),
                workspace_id=uuid.UUID(ws_id),
                source_name="林雷",
                target_name="Lâm Lôi",
                description="Nhân vật chính",
                created_at=models.datetime.utcnow()
            )
        ]
        mock_db.execute.return_value = mock_list
        
        res_list = client.get(f"/api/v1/dictionaries/names?workspace_id={ws_id}")
        assert res_list.status_code == 200
        assert len(res_list.json()) == 1
        assert res_list.json()[0]["source_name"] == "林雷"

    finally:
        app.dependency_overrides.clear()
