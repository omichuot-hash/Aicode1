import pytest
from services.orchestrator import subtitle_parser, ffmpeg_pipeline

def test_ms_to_ass_timestamp():
    # 1. Zero millisecond
    assert subtitle_parser.ms_to_ass_timestamp(0) == "0:00:00.00"
    # 2. 1 second (1000ms)
    assert subtitle_parser.ms_to_ass_timestamp(1000) == "0:00:01.00"
    # 3. 1 minute 5.35 seconds (65350ms)
    assert subtitle_parser.ms_to_ass_timestamp(65350) == "0:01:05.35"
    # 4. 2 hours 15 minutes 30 seconds 10 milliseconds (8130010ms)
    assert subtitle_parser.ms_to_ass_timestamp(8130010) == "2:15:30.01"

def test_compile_to_ass():
    cards = [
        {"start_time_ms": 1200, "end_time_ms": 3800, "text": "{\\k50}Hello {\\k100}world"},
        {"start_time_ms": 4500, "end_time_ms": 7200, "text": "Second line"}
    ]
    style_config = {
        "FontName": "Futura",
        "FontSize": "32",
        "PrimaryColour": "&H000000FF",
        "MarginV": "45"
    }

    # 1. Custom styles compilation check
    compiled = subtitle_parser.compile_to_ass(cards, style_config)
    assert "ScriptType: v4.00+" in compiled
    assert "Style: Default,Futura,32,&H000000FF" in compiled
    assert "MarginV, Encoding\nStyle: Default,Futura,32,&H000000FF,&H000000FF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,2,2,2,10,10,45,1" in compiled
    assert "Dialogue: 0,0:00:01.20,0:00:03.80,Default,,0,0,0,,{\\k50}Hello {\\k100}world" in compiled
    assert "Dialogue: 0,0:00:04.50,0:00:07.20,Default,,0,0,0,,Second line" in compiled

    # 2. Defaults style compilation check
    compiled_default = subtitle_parser.compile_to_ass(cards)
    assert "Style: Default,Arial,48,&H00FFFFFF" in compiled_default

def test_ffmpeg_ass_vs_srt_filter():
    # 1. Test SRT path -> uses subtitles filter
    srt_cmd = ffmpeg_pipeline.build_subtitle_overlay_command("video.mp4", "subtitles.srt", "out.mp4")
    assert "-vf" in srt_cmd
    # Find filter string
    idx = srt_cmd.index("-vf")
    assert srt_cmd[idx + 1] == "subtitles=subtitles.srt"

    # 2. Test ASS path -> uses ass filter
    ass_cmd = ffmpeg_pipeline.build_subtitle_overlay_command("video.mp4", "subtitles.ass", "out.mp4")
    idx = ass_cmd.index("-vf")
    assert ass_cmd[idx + 1] == "ass=subtitles.ass"
