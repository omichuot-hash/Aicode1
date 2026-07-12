import pytest
import uuid
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models
from services.orchestrator.chinese_vietnamese.pipeline import ChineseVietnamesePipeline

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# 1. PIPELINE UNIT TESTS
# ─────────────────────────────────────────────────────────────────

def test_pipeline_normalization():
    pipeline = ChineseVietnamesePipeline()
    # Chinese fullwidth space \u3000 should become normal space
    assert pipeline.normalize_text("苏辰　来到了") == "苏辰 来到了"
    assert pipeline.normalize_text("  带有空格  ") == "带有空格"


def test_pipeline_protect_and_extract():
    pipeline = ChineseVietnamesePipeline()
    # 苏辰 -> NAME, 昆仑山 -> PLACE
    text = "苏辰悄悄地前往昆仑山。"
    protected, mapping, types = pipeline.protect(text)
    
    # Assert placeholders are created contextually
    assert "[NAME_0]" in protected
    assert "[PLACE_0]" in protected
    assert mapping["[NAME_0]"] == "Tô Thần"
    assert mapping["[PLACE_0]"] == "Côn Lôn Sơn"
    assert types["[NAME_0]"] == "NAME"
    assert types["[PLACE_0]"] == "PLACE"


def test_pipeline_restore_exact():
    pipeline = ChineseVietnamesePipeline()
    translated = "[NAME_0] đã đi tới [PLACE_0]."
    mapping = {
        "[NAME_0]": "Tô Thần",
        "[PLACE_0]": "Côn Lôn Sơn"
    }
    restored, warnings = pipeline.restore(translated, mapping)
    assert restored == "Tô Thần đã đi tới Côn Lôn Sơn."
    assert not warnings


def test_pipeline_fuzzy_repair_damaged_placeholders():
    pipeline = ChineseVietnamesePipeline()
    # Case A: AI adds spaces inside brackets -> "[ NAME_0 ]"
    translated_spaces = "[  NAME_0  ] đã đi tới [PLACE_0]."
    mapping = {
        "[NAME_0]": "Tô Thần",
        "[PLACE_0]": "Côn Lôn Sơn"
    }
    restored, warnings = pipeline.restore(translated_spaces, mapping)
    assert restored == "Tô Thần đã đi tới Côn Lôn Sơn."
    assert any("Fuzzy repaired" in w for w in warnings)

    # Case B: AI misses a bracket -> "NAME_0]"
    translated_broken = "NAME_0] đã đi tới [PLACE_0]."
    restored_broken, warnings_broken = pipeline.restore(translated_broken, mapping)
    assert restored_broken == "Tô Thần đã đi tới Côn Lôn Sơn."
    assert any("Loose" in w or "Fuzzy" in w for w in warnings_broken)


def test_pipeline_validation_warnings():
    pipeline = ChineseVietnamesePipeline()
    # Chinese characters remaining
    translated = "Tô Thần đã đi tới Côn Lôn Sơn nhưng còn chữ 中文."
    restored, warnings = pipeline.restore(translated, {})
    assert any("contains remaining untranslated Chinese characters" in w for w in warnings)

    # Unresolved stray placeholders
    translated_stray = "Tô Thần đã đi tới [PLACE_0] và [UNKNOWN_99]."
    restored_stray, warnings_stray = pipeline.restore(translated_stray, {"[PLACE_0]": "Côn Lôn Sơn"})
    assert any("Detected stray unresolved placeholders" in w for w in warnings_stray)


# ─────────────────────────────────────────────────────────────────
# 2. API INTEGRATION TESTS
# ─────────────────────────────────────────────────────────────────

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
        elif "glossary" in query_str or "entries" in query_str:
            # Custom Glossary Entry Mock: "苏辰" -> "Tô Gia Đại Thiếu" (Priority = 50)
            mock_result.scalars.return_value.all.return_value = [
                models.GlossaryEntry(
                    source_text="苏辰",
                    target_text="Tô Gia Đại Thiếu",
                    priority=50
                )
            ]
        return mock_result

    db.execute = mock_execute
    db.commit = AsyncMock()
    return db


def test_api_pipeline_protect_with_glossary(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    payload = {
        "text": "苏辰悄悄地前往昆仑山。",
        "workspace_id": ws_id
    }
    
    try:
        res = client.post("/api/v1/subtitles/pipeline/protect", json=payload)
        assert res.status_code == 200
        data = res.json()
        
        # Verify custom glossary overrides name dictionary ("Tô Gia Đại Thiếu" instead of "Tô Thần")
        assert "[GLOSSARY_0]" in data["protected_text"]
        assert data["protection_map"]["[GLOSSARY_0]"] == "Tô Gia Đại Thiếu"
        assert "[PLACE_0]" in data["protected_text"]
        assert data["protection_map"]["[PLACE_0]"] == "Côn Lôn Sơn"
    finally:
        app.dependency_overrides.clear()


def test_api_pipeline_translate_e2e(mock_db):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    payload = {
        "text": "苏辰悄悄地前往昆仑山。",
        "workspace_id": ws_id,
        "provider": "gemini"
    }

    try:
        # Mocking the AI Provider response inside the client test lifecycle
        # In translate API endpoint: TextGenerationAdapter will generate response
        # Since it runs a Mock Provider Gateway by default if keys are mock, it will succeed
        res = client.post("/api/v1/subtitles/pipeline/translate", json=payload)
        assert res.status_code == 200
        data = res.json()
        
        # Verify full payload schema returned
        assert "original_text" in data
        assert "translated_text" in data
        assert "final_text" in data
        assert "warnings" in data
        assert "processing_time_ms" in data
    finally:
        app.dependency_overrides.clear()
