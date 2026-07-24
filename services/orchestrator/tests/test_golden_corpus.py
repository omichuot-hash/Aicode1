import os
import pytest
from services.orchestrator.subtitle_parser import (
    parse_srt,
    parse_vtt,
    compile_to_srt,
    compile_to_vtt,
    compile_to_ass
)

CORPUS_DIR = os.path.join(os.path.dirname(__file__), "../../../tests/fixtures/golden_corpus")

def test_golden_corpus_standard_srt():
    path = os.path.join(CORPUS_DIR, "sample_standard.srt")
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    cues, warnings = parse_srt(content, strict=True)
    assert len(cues) == 3
    assert cues[0]["start_time_ms"] == 1000
    assert cues[0]["end_time_ms"] == 4500
    assert "Chủ tịch" in cues[0]["text"]

    # Round trip compilation check
    recompiled = compile_to_srt(cues)
    rec_cues, rec_warnings = parse_srt(recompiled, strict=True)
    assert len(rec_cues) == len(cues)
    for orig, rec in zip(cues, rec_cues):
        assert orig["start_time_ms"] == rec["start_time_ms"]
        assert orig["end_time_ms"] == rec["end_time_ms"]
        assert orig["text"] == rec["text"]

def test_golden_corpus_bom_crlf_srt():
    path = os.path.join(CORPUS_DIR, "sample_bom_crlf.srt")
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    cues, warnings = parse_srt(content, strict=False)
    assert len(cues) == 2
    assert cues[0]["start_time_ms"] == 1500

def test_golden_corpus_vtt():
    path = os.path.join(CORPUS_DIR, "sample_standard.vtt")
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    cues, warnings = parse_vtt(content, strict=False)
    assert len(cues) == 2
    
    vtt_compiled = compile_to_vtt(cues)
    assert "WEBVTT" in vtt_compiled

def test_golden_corpus_compile_ass():
    path = os.path.join(CORPUS_DIR, "sample_standard.srt")
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    cues, _ = parse_srt(content, strict=True)
    ass_out = compile_to_ass(cues)
    assert "[Script Info]" in ass_out
    assert "[V4+ Styles]" in ass_out
    assert "Dialogue:" in ass_out
