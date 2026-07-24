"""
Vietnamese Subtitle Quality Control (QC) Engine
Implements Netflix/OTT compliant timed text rules for Vietnamese subtitles.
"""

from typing import List, Dict, Any, Optional

class VietnameseQCEngine:
    def __init__(
        self,
        max_cpl: int = 42,
        max_lines: int = 2,
        max_cps_adult: float = 17.0,
        max_cps_child: float = 13.0,
        min_duration_ms: int = 800,
        min_gap_ms: int = 80,
        target_audience: str = "adult"  # "adult" or "child"
    ):
        self.max_cpl = max_cpl
        self.max_lines = max_lines
        self.max_cps = max_cps_child if target_audience == "child" else max_cps_adult
        self.min_duration_ms = min_duration_ms
        self.min_gap_ms = min_gap_ms

    def validate_cue(self, cue: Dict[str, Any], prev_cue: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        """
        Validates a single subtitle cue against Vietnamese OTT rules.
        Returns a list of issue objects: { "rule": str, "severity": "warning"|"error", "message": str }
        """
        issues: List[Dict[str, Any]] = []
        text = cue.get("target_text", cue.get("text", "")).strip()
        start_ms = cue.get("start_time_ms", 0)
        end_ms = cue.get("end_time_ms", 0)
        duration_ms = end_ms - start_ms

        # 1. Line count check
        lines = text.split("\n")
        if len(lines) > self.max_lines:
            issues.append({
                "rule": "MAX_LINES_EXCEEDED",
                "severity": "error",
                "message": f"Subtitle exceeds max line limit ({len(lines)} > {self.max_lines})"
            })

        # 2. Characters Per Line (CPL) check
        for idx, line in enumerate(lines):
            if len(line) > self.max_cpl:
                issues.append({
                    "rule": "MAX_CPL_EXCEEDED",
                    "severity": "warning",
                    "message": f"Line {idx + 1} length ({len(line)}) exceeds max {self.max_cpl} CPL"
                })

        # 3. Duration & CPS check
        if duration_ms < self.min_duration_ms:
            issues.append({
                "rule": "MIN_DURATION_VIOLATION",
                "severity": "warning",
                "message": f"Cue duration ({duration_ms}ms) is less than minimum {self.min_duration_ms}ms"
            })

        if duration_ms > 0:
            char_count = sum(len(line.strip()) for line in lines)
            duration_sec = duration_ms / 1000.0
            cps = char_count / duration_sec
            if cps > self.max_cps:
                issues.append({
                    "rule": "MAX_CPS_EXCEEDED",
                    "severity": "warning",
                    "message": f"Reading speed {cps:.1f} CPS exceeds limit of {self.max_cps} CPS"
                })

        # 4. Inter-cue gap check
        if prev_cue:
            prev_end_ms = prev_cue.get("end_time_ms", 0)
            gap_ms = start_ms - prev_end_ms
            if gap_ms < 0:
                issues.append({
                    "rule": "TIMING_OVERLAP",
                    "severity": "error",
                    "message": f"Overlap detected with previous cue (gap: {gap_ms}ms)"
                })
            elif gap_ms < self.min_gap_ms:
                issues.append({
                    "rule": "MIN_GAP_VIOLATION",
                    "severity": "warning",
                    "message": f"Inter-cue gap ({gap_ms}ms) is less than minimum {self.min_gap_ms}ms"
                })

        # 5. Dual speaker formatting check
        if len(lines) == 2:
            has_dash_1 = lines[0].strip().startswith("-")
            has_dash_2 = lines[1].strip().startswith("-")
            if has_dash_1 != has_dash_2:
                issues.append({
                    "rule": "DUAL_SPEAKER_FORMATTING",
                    "severity": "warning",
                    "message": "Dual speaker dialogue requires hyphen '-' at the beginning of both lines"
                })

        return issues

    def validate_track(self, cues: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Validates an entire track of cues and produces a summary report.
        """
        cues_sorted = sorted(cues, key=lambda c: c.get("start_time_ms", 0))
        all_issues = []
        critical_count = 0
        warning_count = 0

        for i, cue in enumerate(cues_sorted):
            prev_cue = cues_sorted[i - 1] if i > 0 else None
            cue_issues = self.validate_cue(cue, prev_cue)
            if cue_issues:
                for issue in cue_issues:
                    if issue["severity"] == "error":
                        critical_count += 1
                    else:
                        warning_count += 1
                all_issues.append({
                    "cue_id": cue.get("id"),
                    "sequence_num": cue.get("sequence_num", i + 1),
                    "issues": cue_issues
                })

        return {
            "total_cues": len(cues),
            "cues_with_issues": len(all_issues),
            "critical_count": critical_count,
            "warning_count": warning_count,
            "details": all_issues,
            "qc_passed": critical_count == 0
        }
