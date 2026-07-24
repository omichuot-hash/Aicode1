"""
Sprint 1 Tests — Subtitle Core Foundation
Tests for:
1. subtitle_parser.py strict/lenient modes and round-trip serialization
2. chinese_vietnamese boundary package (preprocessing, dictionaries, quality check)
3. Upload service extension validation
"""
import pytest
from services.orchestrator.subtitle_parser import (
    parse_srt, parse_vtt, compile_to_srt, compile_to_vtt,
    ts_to_ms, ms_to_timestamp
)
from services.orchestrator.chinese_vietnamese.preprocessing import preprocess_chinese_text
from services.orchestrator.chinese_vietnamese.dictionaries import detect_names, apply_glossary
from services.orchestrator.chinese_vietnamese.quality_check import validate_vietnamese_output
from services.orchestrator.chinese_vietnamese.prompt_builder import build_translation_prompt
from services.orchestrator.infrastructure.storage import UploadService, LocalStorageProvider
from services.orchestrator.infrastructure.error_handler import ValidationException
import os
import shutil


# ─────────────────────────────────────────────────────────────────
# 1. SUBTITLE PARSER TESTS
# ─────────────────────────────────────────────────────────────────

BASIC_SRT = """1
00:00:01,000 --> 00:00:03,000
你好世界

2
00:00:04,000 --> 00:00:06,500
再见！
"""

BOM_SRT = "\ufeff" + BASIC_SRT

CRLF_SRT = BASIC_SRT.replace("\n", "\r\n")


def test_parse_srt_basic():
    cues, warnings = parse_srt(BASIC_SRT)
    assert len(cues) == 2
    assert cues[0]["text"] == "你好世界"
    assert cues[1]["text"] == "再见！"
    assert cues[0]["start_time_ms"] == 1000
    assert cues[0]["end_time_ms"] == 3000


def test_parse_srt_bom_strip():
    """BOM character must be stripped transparently."""
    cues, warnings = parse_srt(BOM_SRT)
    assert len(cues) == 2
    assert cues[0]["sequence"] == 1


def test_parse_srt_crlf():
    """CRLF line endings must be normalized."""
    cues, warnings = parse_srt(CRLF_SRT)
    assert len(cues) == 2


def test_parse_srt_overlap_warning():
    """Overlapping timings should produce a warning (lenient mode)."""
    overlapping = """1
00:00:01,000 --> 00:00:05,000
First cue

2
00:00:03,000 --> 00:00:07,000
Second overlapping
"""
    cues, warnings = parse_srt(overlapping, strict=False)
    assert len(cues) == 2
    assert any("overlap" in w.lower() for w in warnings)


def test_parse_srt_strict_overlap_raises():
    """In strict mode, overlapping timings must raise ValueError."""
    overlapping = """1
00:00:01,000 --> 00:00:05,000
First

2
00:00:03,000 --> 00:00:07,000
Overlap
"""
    with pytest.raises(ValueError):
        parse_srt(overlapping, strict=True)


def test_srt_round_trip():
    """Import → compile → re-import should produce identical cue count and texts."""
    cues, _ = parse_srt(BASIC_SRT)
    compiled = compile_to_srt(cues)
    re_parsed, _ = parse_srt(compiled)
    assert len(re_parsed) == len(cues)
    assert re_parsed[0]["text"] == cues[0]["text"]
    assert re_parsed[1]["text"] == cues[1]["text"]


def test_vtt_round_trip():
    """VTT import → compile → re-import should preserve cue texts."""
    vtt = """WEBVTT

00:00:01.000 --> 00:00:03.000
Hello World

00:00:04.000 --> 00:00:06.000
Goodbye
"""
    cues, _ = parse_vtt(vtt)
    assert len(cues) == 2
    compiled = compile_to_vtt(cues)
    assert "WEBVTT" in compiled
    re_parsed, _ = parse_vtt(compiled)
    assert len(re_parsed) == 2


def test_ts_to_ms_padding():
    """Millisecond padding: '5' → 500ms, '50' → 500ms, '500' → 500ms."""
    assert ts_to_ms("0", "0", "0", "5") == 500
    assert ts_to_ms("0", "0", "0", "50") == 500
    assert ts_to_ms("0", "0", "0", "500") == 500


def test_ms_to_timestamp_comma():
    assert ms_to_timestamp(3661001, use_comma=True) == "01:01:01,001"


def test_ms_to_timestamp_dot():
    assert ms_to_timestamp(3661001, use_comma=False) == "01:01:01.001"


# ─────────────────────────────────────────────────────────────────
# 2. CHINESE-VIETNAMESE BOUNDARY MODULE TESTS
# ─────────────────────────────────────────────────────────────────

def test_preprocess_strips_fullwidth_spaces():
    raw = "你好\u3000世界"
    processed = preprocess_chinese_text(raw)
    assert "\u3000" not in processed
    assert "你好 世界" == processed


def test_preprocess_trims_whitespace():
    raw = "  你好  "
    assert preprocess_chinese_text(raw) == "你好"


def test_detect_names_finds_match():
    name_dict = {"苏辰": "Tô Thần", "叶凡": "Diệp Phàm"}
    matches = detect_names("苏辰站了起来。", name_dict)
    assert ("苏辰", "Tô Thần") in matches


def test_detect_names_no_match():
    name_dict = {"苏辰": "Tô Thần"}
    matches = detect_names("没有名字", name_dict)
    assert matches == []


def test_apply_glossary_replaces_term():
    glossary = [{"source_term": "龙", "target_term": "Rồng", "priority": 1}]
    result = apply_glossary("一条龙飞过天空", glossary)
    assert "Rồng" in result
    assert "龙" not in result


def test_apply_glossary_priority_order():
    """Higher priority terms should be applied first."""
    glossary = [
        {"source_term": "大剑", "target_term": "Đại Kiếm", "priority": 2},
        {"source_term": "剑", "target_term": "Kiếm", "priority": 1},
    ]
    result = apply_glossary("他拔出大剑", glossary)
    # "大剑" should match before "剑" due to higher priority AND length
    assert "Đại Kiếm" in result


def test_validate_vietnamese_output_passes():
    assert validate_vietnamese_output("Xin chào thế giới") is True


def test_validate_vietnamese_output_fails_chinese():
    """If Chinese characters remain, output is NOT valid."""
    assert validate_vietnamese_output("Xin chào 世界") is False


def test_validate_vietnamese_output_empty():
    assert validate_vietnamese_output("") is False


def test_build_translation_prompt_xianxia():
    prompt = build_translation_prompt("xianxia", [("苏辰", "Tô Thần")])
    assert "Xianxia" in prompt or "Tiên Hiệp" in prompt
    assert "苏辰" in prompt
    assert "Tô Thần" in prompt


def test_build_translation_prompt_no_glossary():
    prompt = build_translation_prompt("modern", [])
    assert len(prompt) > 0


# ─────────────────────────────────────────────────────────────────
# 3. UPLOAD SERVICE VALIDATION TESTS
# ─────────────────────────────────────────────────────────────────

def test_upload_service_empty_file_rejected():
    svc = UploadService()
    with pytest.raises(ValidationException, match="empty"):
        svc.handle_upload(b"", "test.srt")


def test_upload_service_extension_restriction():
    """When allowed_extensions is provided, wrong extensions are rejected."""
    svc = UploadService()
    with pytest.raises(ValidationException, match="not allowed"):
        svc.handle_upload(b"1\n00:00:01,000 --> 00:00:02,000\nHi\n", "video.mp4",
                          allowed_extensions=(".srt", ".vtt"))


def test_upload_service_mp4_allowed_by_default():
    """Without allowed_extensions, any extension should be accepted (backward compat)."""
    provider = LocalStorageProvider(base_dir="test_storage_sprint1")
    svc = UploadService(provider)
    try:
        data = b"fake video content"
        res = svc.handle_upload(data, "video.mp4")  # No allowed_extensions → accept all
        assert res["size_bytes"] == len(data)
    finally:
        if os.path.exists("test_storage_sprint1"):
            shutil.rmtree("test_storage_sprint1")


def test_upload_service_srt_accepted():
    """SRT files must be accepted when restricted to subtitle formats."""
    provider = LocalStorageProvider(base_dir="test_storage_srt")
    svc = UploadService(provider)
    try:
        data = b"1\n00:00:01,000 --> 00:00:02,000\nHello\n"
        res = svc.handle_upload(data, "subtitles.srt", allowed_extensions=(".srt", ".vtt"))
        assert "checksum" in res
    finally:
        if os.path.exists("test_storage_srt"):
            shutil.rmtree("test_storage_srt")
