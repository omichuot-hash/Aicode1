import pytest
from services.orchestrator.services.vietnamese_qc_engine import VietnameseQCEngine

def test_qc_valid_cue():
    qc = VietnameseQCEngine()
    cue = {
        "id": "cue-1",
        "sequence_num": 1,
        "start_time_ms": 1000,
        "end_time_ms": 4000,
        "target_text": "Xin chào thế giới,\nđây là phụ đề mẫu."
    }
    issues = qc.validate_cue(cue)
    assert len(issues) == 0

def test_qc_max_cpl_exceeded():
    qc = VietnameseQCEngine(max_cpl=42)
    cue = {
        "id": "cue-2",
        "sequence_num": 2,
        "start_time_ms": 1000,
        "end_time_ms": 4000,
        "target_text": "Đây là một dòng phụ đề rất rất dài vượt quá giới hạn 42 ký tự tối đa của một dòng phụ đề chuẩn OTT"
    }
    issues = qc.validate_cue(cue)
    assert any(i["rule"] == "MAX_CPL_EXCEEDED" for i in issues)

def test_qc_cps_exceeded():
    qc = VietnameseQCEngine(max_cps_adult=15.0)
    cue = {
        "id": "cue-3",
        "sequence_num": 3,
        "start_time_ms": 1000,
        "end_time_ms": 2000,  # 1 second duration
        "target_text": "Phụ đề dài này được hiển thị quá nhanh trong một giây làm vượt giới hạn tốc độ đọc"
    }
    issues = qc.validate_cue(cue)
    assert any(i["rule"] == "MAX_CPS_EXCEEDED" for i in issues)

def test_qc_overlap_and_gap():
    qc = VietnameseQCEngine(min_gap_ms=80)
    cue1 = {"id": "c1", "start_time_ms": 1000, "end_time_ms": 2000, "target_text": "Cue 1"}
    cue2 = {"id": "c2", "start_time_ms": 1900, "end_time_ms": 3000, "target_text": "Cue 2"}  # Overlap
    
    issues = qc.validate_cue(cue2, cue1)
    assert any(i["rule"] == "TIMING_OVERLAP" for i in issues)

def test_qc_track_validation():
    qc = VietnameseQCEngine()
    cues = [
        {"id": "c1", "start_time_ms": 1000, "end_time_ms": 3000, "target_text": "Chào bạn"},
        {"id": "c2", "start_time_ms": 2900, "end_time_ms": 4000, "target_text": "Phụ đề đè nhau"}
    ]
    report = qc.validate_track(cues)
    assert report["total_cues"] == 2
    assert report["critical_count"] > 0
    assert report["qc_passed"] is False
