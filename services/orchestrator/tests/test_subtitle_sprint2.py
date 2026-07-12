import pytest
import json
from unittest.mock import AsyncMock, MagicMock
from services.orchestrator.subtitle_parser import parse_srt, parse_vtt, compile_to_srt, compile_to_vtt
from services.orchestrator import models
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.database import get_db


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_subtitle_mock(cards: list) -> models.Subtitle:
    """Create an in-memory Subtitle model with given cue cards."""
    return models.Subtitle(
        id="sub_25_test",
        video_clip_id="clip_25_test",
        language_code="en",
        timestamps_json=cards
    )

def _setup_mock_db(mock_db: AsyncMock, subtitle: models.Subtitle) -> None:
    """Wire a mock DB session to return the given subtitle."""
    mock_result = MagicMock()
    mock_result.scalars.return_value.first.return_value = subtitle
    mock_db.execute.return_value = mock_result
    mock_db.commit = AsyncMock()

def _auth_override():
    return models.User(id="user_test", role="editor")


# ---------------------------------------------------------------------------
# Sprint 2 — Parser & compiler tests
# ---------------------------------------------------------------------------

def test_lenient_srt_millisecond_padding():
    lenient_srt = """
1
01:02:03.4 --> 01:02:05.15
Line one dialogue text
"""
    parsed, warnings = parse_srt(lenient_srt)
    assert len(parsed) == 1
    assert parsed[0]["start_time_ms"] == 3723400
    assert parsed[0]["end_time_ms"] == 3725150
    assert parsed[0]["text"] == "Line one dialogue text"


def test_de_overlapping_logic():
    """Lenient mode: overlaps produce warnings but DO NOT mutate the original timestamps."""
    overlapping_srt = """1
00:00:01,000 --> 00:00:03,000
First segment

2
00:00:02,000 --> 00:00:05,000
Second segment
"""
    parsed, warnings = parse_srt(overlapping_srt, strict=False)
    assert len(parsed) == 2
    # Original timestamps preserved — no auto-mutation in lenient mode
    assert parsed[0]["start_time_ms"] == 1000
    assert parsed[0]["end_time_ms"] == 3000
    assert parsed[1]["start_time_ms"] == 2000
    assert parsed[1]["end_time_ms"] == 5000
    # A warning must be emitted about the overlap
    assert any("overlap" in w.lower() for w in warnings)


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
    mock_db = AsyncMock()
    mock_subtitle = _make_subtitle_mock([
        {"start_time_ms": 1000, "end_time_ms": 3000, "text": "Mock subtitle text"}
    ])
    mock_subtitle.id = "sub_test_123"
    _setup_mock_db(mock_db, mock_subtitle)

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = _auth_override

        res = client.get("/api/v1/subtitles/sub_test_123/export?format=srt")
        assert res.status_code == 200
        assert "00:00:01,000 --> 00:00:03,000" in res.text
        assert "Mock subtitle text" in res.text
    finally:
        app.dependency_overrides.clear()


# ---------------------------------------------------------------------------
# Sprint 2.5 — New endpoint tests
# ---------------------------------------------------------------------------

def test_shift_positive():
    """POST /subtitles/{id}/shift with a positive offset shifts all cues correctly."""
    client = TestClient(app)
    cards = [
        {"start_time_ms": 1000, "end_time_ms": 3000, "text": "First"},
        {"start_time_ms": 4000, "end_time_ms": 6000, "text": "Second"},
    ]
    sub = _make_subtitle_mock(cards)
    mock_db = AsyncMock()
    _setup_mock_db(mock_db, sub)

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = _auth_override

        res = client.post("/api/v1/subtitles/sub_25_test/shift", json={"shift_ms": 5000})
        assert res.status_code == 200
        data = res.json()
        assert data["shift_ms"] == 5000
        assert data["cards_count"] == 2
        # Verify in-memory object was mutated
        assert sub.timestamps_json[0]["start_time_ms"] == 6000
        assert sub.timestamps_json[1]["start_time_ms"] == 9000
    finally:
        app.dependency_overrides.clear()


def test_shift_negative_clamp():
    """POST /subtitles/{id}/shift with a shift producing negative timestamps is rejected with 400."""
    client = TestClient(app)
    sub = _make_subtitle_mock([
        {"start_time_ms": 500, "end_time_ms": 2000, "text": "Early cue"},
    ])
    mock_db = AsyncMock()
    _setup_mock_db(mock_db, sub)

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = _auth_override

        res = client.post("/api/v1/subtitles/sub_25_test/shift", json={"shift_ms": -99999})
        assert res.status_code == 400
        body = res.text.lower()
        assert "negative" in body or "timestamp" in body
    finally:
        app.dependency_overrides.clear()


def test_patch_single_card():
    """PATCH /subtitles/{id}/card/0 updates one cue; other cues are unchanged."""
    client = TestClient(app)
    sub = _make_subtitle_mock([
        {"start_time_ms": 1000, "end_time_ms": 3000, "text": "Original"},
        {"start_time_ms": 4000, "end_time_ms": 6000, "text": "Unchanged"},
    ])
    mock_db = AsyncMock()
    _setup_mock_db(mock_db, sub)

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = _auth_override

        res = client.patch(
            "/api/v1/subtitles/sub_25_test/card/0",
            json={"start_time_ms": 1500, "end_time_ms": 3500, "text": "Updated text"}
        )
        assert res.status_code == 200
        data = res.json()
        assert data["card_index"] == 0
        assert data["updated_card"]["text"] == "Updated text"
        # Second card must be unchanged
        assert sub.timestamps_json[1]["text"] == "Unchanged"
    finally:
        app.dependency_overrides.clear()


def test_put_schema_validation():
    """PUT /subtitles/{id} with a card missing 'text' field returns 422 Unprocessable Entity."""
    client = TestClient(app)
    mock_db = AsyncMock()
    _setup_mock_db(mock_db, _make_subtitle_mock([]))

    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        from services.orchestrator.routes.auth import get_current_user
        app.dependency_overrides[get_current_user] = _auth_override

        # Missing 'text' — the global error handler remaps Pydantic
        # validation errors to 400 (Bad Request) in this project.
        # We assert the response is a 4xx client error (either 400 or 422).
        res = client.put(
            "/api/v1/subtitles/sub_25_test",
            json={"cards": [{"start_time_ms": 100, "end_time_ms": 1000}]}
        )
        assert res.status_code in (400, 422), (
            f"Expected 400 or 422 for missing 'text' field, got {res.status_code}"
        )
    finally:
        app.dependency_overrides.clear()
