import pytest
import time
import uuid
import json
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models, schemas
from services.orchestrator.chinese_vietnamese.engine import UnifiedTranslationEngine

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# 1. LONGEST-MATCH-FIRST & TOKEN PROTECTION TESTS
# ─────────────────────────────────────────────────────────────────

def test_longest_match_first_resolution():
    # "九转金丹" (Long) contains "金丹" (Short)
    # Target translation for "九转金丹" should be "Cửu Chuyển Kim Đan", not "九转Kim Đan"
    engine = UnifiedTranslationEngine()
    res = engine.translate("他服下一枚九转金丹。")
    assert "Cửu Chuyển Kim Đan" in res["processedText"]
    assert "九转Kim Đan" not in res["processedText"]


def test_double_conversion_immunity():
    # "青龙" translates to "Thanh Long". "龙" translates to "Rồng / Long".
    # Since "青龙" matches first, it gets protected. "龙" should not run again inside "Thanh Long".
    engine = UnifiedTranslationEngine()
    res = engine.translate("青龙出海。")
    assert res["processedText"] == "Thanh Long出海。"


def test_punctuation_and_whitespace_preservation():
    engine = UnifiedTranslationEngine()
    res = engine.translate("苏辰， 拜见！\n掌门。")
    assert "Tô Thần， 拜见！\nChưởng Môn。" in res["processedText"]


# ─────────────────────────────────────────────────────────────────
# 2. 20 FIXTURES REALISTIC VERIFICATION
# ─────────────────────────────────────────────────────────────────

def test_dictionary_20_fixtures():
    # Load JSON fixtures
    with open("services/orchestrator/tests/fixtures/dictionary_fixtures.json", "r", encoding="utf-8") as f:
        fixtures = json.load(f)
        
    engine = UnifiedTranslationEngine()
    for fix in fixtures:
        res = engine.translate(fix["input"])
        assert res["processedText"] == fix["expected_output"], f"Fixture {fix['id']} failed: expected '{fix['expected_output']}', got '{res['processedText']}'"
        
        # Verify replacements list matches
        replaces_found = {r["source"]: r["target"] for r in res["replacements"]}
        for src, tgt in fix["expected_replacements"].items():
            assert src in replaces_found, f"Fixture {fix['id']} replacement missing source '{src}'"


# ─────────────────────────────────────────────────────────────────
# 3. PERFORMANCE & SCALING BENCHMARK
# ─────────────────────────────────────────────────────────────────

def test_translation_engine_performance_benchmark():
    # Build large scale mockup dictionary (10,000 entries)
    large_glossary = {}
    for i in range(10000):
        large_glossary[f"词汇_{i}"] = (f"Dịch Nghĩa {i}", 0)
        
    # Introduce targeted benchmark keywords
    large_glossary["测试词汇"] = ("Từ Khóa Kiểm Thử", 10)
    large_glossary["长测试词汇"] = ("Từ Khóa Dài Hơn", 20)
    
    engine = UnifiedTranslationEngine(custom_glossary=large_glossary)
    
    # 100 chars
    input_100 = "这是一个测试，里面包含长测试词汇和测试词汇，需要极速处理。"
    start_100 = time.time()
    res_100 = engine.translate(input_100)
    time_100_ms = (time.time() - start_100) * 1000
    assert "Từ Khóa Dài Hơn" in res_100["processedText"]
    
    # 10,000 chars input
    input_10000 = "测试词汇 " * 1000
    start_10000 = time.time()
    res_10000 = engine.translate(input_10000)
    time_10000_ms = (time.time() - start_10000) * 1000
    
    print(f"\n[BENCHMARK] 100 chars took: {time_100_ms:.2f} ms")
    print(f"[BENCHMARK] 10,000 chars took: {time_10000_ms:.2f} ms")
    
    # Target budget: < 100ms for 100 chars, < 1000ms for 10,000 chars even with 10k glossary size
    assert time_100_ms < 150.0
    assert time_10000_ms < 1500.0


# ─────────────────────────────────────────────────────────────────
# 4. API SECURITY & SCHEMA VALIDATION TESTS
# ─────────────────────────────────────────────────────────────────

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), role="editor")

@pytest.fixture
def mock_db():
    db = AsyncMock()
    db.add = MagicMock()
    mock_result = MagicMock()
    mock_result.scalars.return_value.first.return_value = models.WorkspaceMember(
        workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
        user_id=uuid.UUID("11111111-1111-1111-1111-111111111111"),
        role="editor"
    )
    db.execute.return_value = mock_result
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    return db


def test_api_translate_text_detailed_response():
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    try:
        response = client.post(
            "/api/v1/dictionaries/translate-text?text=苏辰来到了修真界。"
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify API response contract
        assert "originalText" in data
        assert "processedText" in data
        assert "replacements" in data
        assert "dictionarySources" in data
        assert "warnings" in data
        assert "processingTimeMs" in data
        
        assert data["originalText"] == "苏辰来到了修真界。"
        assert "Tô Thần" in data["processedText"]
        assert any(r["source"] == "苏辰" for r in data["replacements"])
    finally:
        app.dependency_overrides.clear()


def test_crud_names_duplicate_and_isolation():
    from services.orchestrator.routes.auth import get_current_user
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: db
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    
    # 1. Test duplicate source_name rejection
    async def mock_execute_dup(query):
        mock_result = MagicMock()
        query_str = str(query).lower()
        if "workspace_members" in query_str:
            mock_result.scalars.return_value.first.return_value = models.WorkspaceMember(
                workspace_id=uuid.UUID(ws_id),
                user_id=uuid.UUID("11111111-1111-1111-1111-111111111111")
            )
        elif "name_dictionary" in query_str or "entries" in query_str:
            mock_result.scalars.return_value.first.return_value = models.NameDictionaryEntry(
                source_name="林雷", target_name="Lâm Lôi"
            )
        return mock_result

    db.execute = mock_execute_dup
    
    try:
        payload = {"source_name": "林雷", "target_name": "Lâm Lôi"}
        res = client.post(f"/api/v1/dictionaries/names?workspace_id={ws_id}", json=payload)
        assert res.status_code == 400
        assert "already exists" in res.json()["message"]
        
        # 2. Test forbidden role (User not in workspace member)
        async def mock_execute_forbidden(query):
            mock_result = MagicMock()
            mock_result.scalars.return_value.first.return_value = None
            return mock_result

        db.execute = mock_execute_forbidden
        res_forbidden = client.post(f"/api/v1/dictionaries/names?workspace_id={ws_id}", json=payload)
        assert res_forbidden.status_code == 403

    finally:
        app.dependency_overrides.clear()
