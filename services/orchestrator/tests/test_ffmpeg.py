import pytest
from services.orchestrator import ffmpeg_pipeline

def test_concat_command_builder():
    videos = ["/tmp/v1.mp4", "/tmp/v2.mp4"]
    output = "/tmp/out.mp4"
    
    cmd = ffmpeg_pipeline.build_concat_command(videos, output)
    
    # Assert inputs enqueued
    assert "-i" in cmd
    assert "/tmp/v1.mp4" in cmd
    assert "/tmp/v2.mp4" in cmd
    
    # Assert concat flags compiled
    assert any("concat=n=2:v=1:a=1" in arg for arg in cmd)
    assert cmd[-1] == output

def test_concat_empty_raises_error():
    with pytest.raises(ValueError):
        ffmpeg_pipeline.build_concat_command([], "/tmp/out.mp4")

def test_audio_overlay_command_builder():
    video = "/tmp/input.mp4"
    audio = "/tmp/input.wav"
    output = "/tmp/mix.mp4"
    
    cmd = ffmpeg_pipeline.build_audio_overlay_command(video, audio, output)
    
    # Assert stream mixer enqueued
    assert any("amix=inputs=2:duration=first" in arg for arg in cmd)
    assert "-c:v" in cmd
    assert "copy" in cmd
    assert cmd[-1] == output

def test_subtitle_hardburn_command_builder():
    video = "/tmp/input.mp4"
    srt = "C:\\projects\\subtitles.srt"
    output = "/tmp/burn.mp4"
    
    cmd = ffmpeg_pipeline.build_subtitle_overlay_command(video, srt, output)
    
    # Assert escapes colon paths formatting
    expected_path = "C\\:/projects/subtitles.srt"
    assert any(f"subtitles={expected_path}" in arg for arg in cmd)
    assert cmd[-1] == output
