from services.orchestrator import subtitle_parser

def test_srt_parsing():
    srt_content = """1
00:00:01,120 --> 00:00:03,450
Control, we have a warning.

2
00:00:04,500 --> 00:00:07,200
Hatch is unlocked."""
    
    parsed, warnings = subtitle_parser.parse_srt(srt_content)
    assert len(parsed) == 2
    assert parsed[0]["start_time_ms"] == 1120
    assert parsed[0]["end_time_ms"] == 3450
    assert parsed[0]["text"] == "Control, we have a warning."
    
    assert parsed[1]["start_time_ms"] == 4500
    assert parsed[1]["end_time_ms"] == 7200
    assert parsed[1]["text"] == "Hatch is unlocked."

def test_vtt_parsing():
    vtt_content = """WEBVTT

00:00:01.120 --> 00:00:03.450
Control, we have a warning.

00:00:04.500 --> 00:00:07.200
Hatch is unlocked."""
    
    parsed, warnings = subtitle_parser.parse_vtt(vtt_content)
    assert len(parsed) == 2
    assert parsed[0]["start_time_ms"] == 1120
    assert parsed[0]["end_time_ms"] == 3450
    assert parsed[0]["text"] == "Control, we have a warning."
    
    assert parsed[1]["start_time_ms"] == 4500
    assert parsed[1]["end_time_ms"] == 7200
    assert parsed[1]["text"] == "Hatch is unlocked."

