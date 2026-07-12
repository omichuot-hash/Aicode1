import pytest
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.database import get_db
from services.orchestrator import models

def _auth_override():
    return models.User(id="user_test", role="editor")

def _setup_mock_db(mock_db: AsyncMock, subtitle: models.Subtitle):
    mock_result = MagicMock()
    mock_result.scalars.return_value.first.return_value = subtitle
    mock_db.execute.return_value = mock_result
    mock_db.commit = AsyncMock()

def test_subtitle_qc_analyzer_rules():
    client = TestClient(app)
    mock_db = AsyncMock()
    
    # Intentionally trigger overlaps, short gaps, excessive characters counts, and line numbers
    mock_cues = [
        {"start_time_ms": 1000, "end_time_ms": 4000, "text": "First normal caption block."},
        {"start_time_ms": 3500, "end_time_ms": 6000, "text": "This overlaps first."}, # Overlap error!
        {"start_time_ms": 6050, "end_time_ms": 8000, "text": "Short gap card."}, # Gap warning (<100ms)
        {"start_time_ms": 9000, "end_time_ms": 10000, "text": "This sentence is way too long to read within one single second duration!"}, # High CPS error (>20)
        {"start_time_ms": 11000, "end_time_ms": 14000, "text": "Line 1\nLine 2\nLine 3"} # Line count warning (>2)
    ]
    
    mock_sub = models.Subtitle(
        id="sub_qc_test",
        video_clip_id="clip_test",
        language_code="en",
        timestamps_json=mock_cues
    )
    _setup_mock_db(mock_db, mock_sub)
    
    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # Trigger QC endpoint
        res = client.get("/api/v1/subtitles/sub_qc_test/qc")
        assert res.status_code == 200
        
        data = res.json()
        assert data["subtitle_id"] == "sub_qc_test"
        assert data["warning_count"] == 6
        
        # Verify specific rules triggered
        warn_types = [w["rule_type"] for w in data["warnings_list"]]
        assert "overlap" in warn_types
        assert "min_gap" in warn_types
        assert "high_cps" in warn_types
        assert "high_wpm" in warn_types
        assert "line_count" in warn_types
        assert "line_length_excess" in warn_types
        assert data["translation_quality_score"] < 100.0
        
        # Verify suggestions populated for line length excess
        length_warn = next(w for w in data["warnings_list"] if w["rule_type"] == "line_length_excess")
        assert len(length_warn["suggestions"]) > 0
        
        # Test auto-split endpoint
        res_split = client.get("/api/v1/subtitles/sub_qc_test/auto-split")
        assert res_split.status_code == 200
        split_data = res_split.json()
        assert len(split_data["suggestions"]) == 1
        assert split_data["suggestions"][0]["cue_index"] == 3 # index of card 4
        assert "\n" in split_data["suggestions"][0]["suggested_text"]

    finally:
        app.dependency_overrides.clear()

def test_subtitle_speaker_color_mappings():
    # Assert Subtitle models accept color mapping parameters
    sub = models.Subtitle(
        id="sub_color_test",
        video_clip_id="clip_test",
        speaker_color_mappings={"SPEAKER_00": "#f59e0b", "SPEAKER_01": "#10b981"}
    )
    assert sub.speaker_color_mappings == {"SPEAKER_00": "#f59e0b", "SPEAKER_01": "#10b981"}
    assert sub.id == "sub_color_test"
