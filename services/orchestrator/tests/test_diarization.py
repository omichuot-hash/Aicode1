import pytest
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
from services.orchestrator.main import app
from services.orchestrator.routes.auth import get_current_user
from services.orchestrator.database import get_db
from services.orchestrator import models
diarization = pytest.importorskip("diarization", reason="diarization native module not available in this environment")
diarization_engine = diarization.diarization_engine

def _auth_override():
    return models.User(id="user_test", role="editor")

def _make_subtitle_mock() -> models.Subtitle:
    return models.Subtitle(
        id="sub_test",
        video_clip_id="clip_test",
        language_code="en",
        timestamps_json=[]
    )

def _setup_mock_db(mock_db: AsyncMock, subtitle: models.Subtitle) -> None:
    mock_result = MagicMock()
    mock_result.scalars.return_value.first.return_value = subtitle
    mock_db.execute.return_value = mock_result
    mock_db.commit = AsyncMock()

def test_diarization_simulation():
    # 1. Test engine directly with mock bytes
    mock_audio_bytes = b"\x00" * 64000  # 2 seconds of audio
    segments = diarization_engine.diarize_audio(mock_audio_bytes)
    
    assert len(segments) > 0
    assert segments[0]["speaker"] == "SPEAKER_00"
    assert segments[0]["start_time_ms"] == 0
    assert segments[0]["end_time_ms"] == 2000

def test_diarize_endpoint_route():
    client = TestClient(app)
    mock_db = AsyncMock()
    mock_sub = _make_subtitle_mock()
    _setup_mock_db(mock_db, mock_sub)

    app.dependency_overrides[get_current_user] = _auth_override
    app.dependency_overrides[get_db] = lambda: mock_db
    
    try:
        # Mocking file upload payload
        file_payload = {"file": ("test.wav", b"\x00" * 32000, "audio/wav")}
        
        # Call API trigger route
        res = client.post(
            "/api/v1/subtitles/sub_test/diarize",
            files=file_payload
        )
        
        # Verify schema outputs match Sprint 5 objectives
        assert res.status_code == 202
        data = res.json()
        assert "job_id" in data
        assert data["status"] == "completed"
        assert len(data["segments"]) > 0
        assert data["segments"][0]["speaker"] == "SPEAKER_00"
        assert data["segments"][0]["start_time_ms"] == 0
    finally:
        app.dependency_overrides.clear()
