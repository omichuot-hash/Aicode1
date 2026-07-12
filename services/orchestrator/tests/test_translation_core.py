import pytest
import uuid
import json
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock

from services.orchestrator.main import app
from services.orchestrator.database import get_db
from services.orchestrator import models, schemas
from services.orchestrator.chinese_vietnamese.tm_engine import TranslationMemoryEngine
from services.orchestrator.chinese_vietnamese.orchestrator import (
    PromptBuilder, OutputValidator, CostCalculator, TranslationOrchestrator
)

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────
# 1. TRANSLATION MEMORY UNIT TESTS
# ─────────────────────────────────────────────────────────────────

def test_tm_levenshtein_ratio():
    tm = TranslationMemoryEngine()
    # Identical
    assert tm.levenshtein_ratio("苏辰来到了修真界", "苏辰来到了修真界") == 1.0
    # Slightly different
    assert tm.levenshtein_ratio("苏辰来到了修真界", "苏辰悄悄地来到了修真界") > 0.7
    # Completely different
    assert tm.levenshtein_ratio("苏辰来到了修真界", "苹果很好吃") < 0.2


@pytest.mark.asyncio
async def test_tm_search_and_retrieve():
    db = AsyncMock()
    # Mocking select returns for TM
    mock_res = MagicMock()
    mock_res.scalars.return_value.all.return_value = [
        models.TranslationMemoryEntry(
            source_text="苏辰来到了修真界",
            target_text="Tô Thần đã tới Tu Chân Giới"
        )
    ]
    db.execute.return_value = mock_res
    
    tm = TranslationMemoryEngine()
    ws_id = uuid.uuid4()
    
    # Check exact match
    match, score = await tm.find_match("苏辰来到了修真界", ws_id, db)
    assert match == "Tô Thần đã tới Tu Chân Giới"
    assert score == 1.0

    # Check fuzzy match below threshold (e.g. threshold = 0.95 vs score ~ 0.77)
    match_fail, score_fail = await tm.find_match("苏辰悄然来到了修真界", ws_id, db, threshold=0.95)
    assert match_fail is None
    assert score_fail > 0.70


# ─────────────────────────────────────────────────────────────────
# 2. PROMPT BUILDER & STYLES TESTS
# ─────────────────────────────────────────────────────────────────

def test_prompt_builder_profiles():
    pb = PromptBuilder()
    # Historical profile includes royal honorific instructions
    prompt_hist = pb.build("historical", "陛下起驾。")
    assert "royal honorifics" in prompt_hist
    assert "陛下起驾。" in prompt_hist

    # Cultivation profile contains cultivation terms instructions
    prompt_cult = pb.build("cultivation", "突破金丹。")
    assert "cultivation" in prompt_cult


# ─────────────────────────────────────────────────────────────────
# 3. OUTPUT VALIDATOR TESTS
# ─────────────────────────────────────────────────────────────────

def test_output_validator_rules():
    # A. Chinese remaining detection
    warnings_cn = OutputValidator.validate("苏辰", "Tô Thần 还是 Chinese", {})
    assert any("remaining untranslated Chinese" in w for w in warnings_cn)

    # B. Repeated words
    warnings_dup = OutputValidator.validate("你好", "Chào bạn bạn khỏe không", {})
    assert any("repeated word" in w for w in warnings_dup)

    # C. Sentence too long (>80 characters)
    long_translation = "A" * 85
    warnings_len = OutputValidator.validate("你好", long_translation, {})
    assert any("exceeds optimal read length" in w for w in warnings_len)

    # D. Missing punctuation
    warnings_punc = OutputValidator.validate("你是谁？", "Bạn là ai", {})
    assert any("Missing terminal punctuation" in w for w in warnings_punc)


# ─────────────────────────────────────────────────────────────────
# 4. PROVIDER FALLBACK & RETRY SCHEDULER
# ─────────────────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_orchestrator_fallback_routing():
    db = AsyncMock()
    # Mocking TM select query returning empty list
    mock_empty = MagicMock()
    mock_empty.scalars.return_value.all.return_value = []
    db.execute.return_value = mock_empty
    db.add = MagicMock()
    db.commit = AsyncMock()

    ws_id = uuid.uuid4()
    orchestrator = TranslationOrchestrator(db)
    
    # Force mock pipeline protect/restore calls
    # Call translation on a simple text.
    # It will fallback sequentially across mock providers (Gemini -> OpenRouter -> OpenAI -> DeepSeek)
    res = await orchestrator.translate_cue("苏辰来到了修真界。", ws_id, provider="gemini")
    assert res["final_text"] != ""
    assert res["provider_used"] in ["gemini", "openrouter", "openai", "deepseek"]
    assert not res["is_fallback"] # Because mock adapters succeed immediately


# ─────────────────────────────────────────────────────────────────
# 5. API INTEGRATION E2E TEST
# ─────────────────────────────────────────────────────────────────

def _auth_override():
    return models.User(id=uuid.UUID("11111111-1111-1111-1111-111111111111"), role="editor")

@pytest.fixture
def mock_db_api():
    db = AsyncMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    
    async def mock_execute(query):
        mock_result = MagicMock()
        query_str = str(query).lower()
        if "workspace_members" in query_str:
            mock_result.scalars.return_value.first.return_value = models.WorkspaceMember(
                workspace_id=uuid.UUID("22222222-2222-2222-2222-222222222222"),
                user_id=uuid.UUID("11111111-1111-1111-1111-111111111111")
            )
        elif "subtitles" in query_str:
            mock_result.scalars.return_value.first.return_value = models.Subtitle(
                id=uuid.UUID("33333333-3333-3333-3333-333333333333"),
                video_clip_id=uuid.UUID("44444444-4444-4444-4444-444444444444"),
                srt_content="第一句\n第二句",
                vtt_content=None
            )
        elif "translation_jobs" in query_str:
            from datetime import datetime
            now = datetime.utcnow()
            mock_result.scalars.return_value.first.return_value = models.TranslationJob(
                id=uuid.UUID("55555555-5555-5555-5555-555555555555"),
                track_id=uuid.UUID("33333333-3333-3333-3333-333333333333"),
                status="pending",
                progress=0.0,
                created_at=now,
                updated_at=now
            )
        return mock_result

    db.execute = mock_execute
    return db


def test_api_translation_jobs_lifecycle(mock_db_api):
    from services.orchestrator.routes.auth import get_current_user
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db_api
    
    ws_id = "22222222-2222-2222-2222-222222222222"
    sub_id = "33333333-3333-3333-3333-333333333333"
    
    try:
        # 1. Create Job
        payload = {
            "subtitle_id": sub_id,
            "workspace_id": ws_id,
            "provider": "gemini",
            "prompt_profile": "donghua"
        }
        res_create = client.post("/api/v1/translation/jobs", json=payload)
        assert res_create.status_code == 201
        job_data = res_create.json()
        assert job_data["status"] == "pending"
        
        # 2. Get Job Details
        job_id = job_data["id"]
        res_get = client.get(f"/api/v1/translation/jobs/{job_id}")
        assert res_get.status_code == 200
        
        # 3. Health check providers list
        res_prov = client.get("/api/v1/translation/providers")
        assert res_prov.status_code == 200
        assert len(res_prov.json()) == 4
        assert res_prov.json()[0]["provider"] == "gemini"
    finally:
        app.dependency_overrides.clear()
