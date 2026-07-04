import pytest
import io
import json
from unittest.mock import AsyncMock, MagicMock
from services.orchestrator.subtitle_parser import parse_srt, parse_vtt, compile_to_srt, compile_to_vtt
from services.orchestrator import models
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.database import get_db

def test_lenient_srt_millisecond_padding():
    lenient_srt = """
1
01:02:03.4 --> 01:02:05.15
Line one dialogue text
"""
    parsed = parse_srt(lenient_srt)
    assert len(parsed) == 1
    assert parsed[0]["start_time_ms"] == 3723400
    assert parsed[0]["end_time_ms"] == 3725150
    assert parsed[0]["text"] == "Line one dialogue text"

def test_de_overlapping_logic():
    overlapping_srt = """
1
00:00:01,000 --> 00:00:03,000
First segment
2
00:00:02,000 --> 00:00:05,000
Second segment
"""
    parsed = parse_srt(overlapping_srt)
    assert len(parsed) == 2
    assert parsed[0]["start_time_ms"] == 1000
    assert parsed[0]["end_time_ms"] == 3000
    assert parsed[1]["start_time_ms"] == 3000
    assert parsed[1]["end_time_ms"] == 5000

def test_compilation_compilers():
    cards = [
        {"start_time_ms": 1000, "end_time_ms": 2500, "text": "Hello world"},
        {"start_time_ms": 3000, "end_time_ms": 4000, "text": "Goodbye"}
    ]
    compiled_srt = compile_to_srt(cards)
    assert "1" in compiled_srt
    assert "00:00:01,000 --> 00:00:02,500" in compiled_srt
    
    compiled_vtt = compile_to_vtt(cards)
    assert "WEBVTT" in compiled_vtt
    assert "00:00:01.000 --> 00:00:02.500" in compiled_vtt

def test_mock_subtitles_export():
    client = TestClient(app)
    
    # Mock database session to return a valid subtitle card
    mock_db = AsyncMock()
    mock_subtitle = models.Subtitle(
        id="sub_test_123",
        video_clip_id="clip_test_123",
        language_code="en",
        timestamps_json=[
            {"start_time_ms": 1000, "end_time_ms": 3000, "text": "Mock subtitle text"}
        ]
    )
    
    # Mock DB query result
    mock_result = MagicMock()
    mock_result.scalars.return_value.first.return_value = mock_subtitle
    mock_db.execute.return_value = mock_result
    
    # Override FastAPI DB dependency
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        # Mock auth get_current_user to bypass token verification
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = lambda: models.User(id="user_test", role="editor")
        
        # Test subtitle export GET endpoint
        res = client.get("/api/v1/subtitles/sub_test_123/export?format=srt")
        assert res.status_code == 200
        assert "1" in res.text
        assert "00:00:01,000 --> 00:00:03,000" in res.text
        assert "Mock subtitle text" in res.text
    finally:
        app.dependency_overrides.clear()
