import re
from typing import List, Dict, Tuple

# Captures: HH MM SS sep(`,` or `.`) ms (1-3 digits)
TS_CAPTURE = r"(\d{1,2}):([0-5]?\d):([0-5]?\d)[,.](\d{1,3})"
TIMING_PATTERN = re.compile(rf"\s*{TS_CAPTURE}\s*-->\s*{TS_CAPTURE}")

def ts_to_ms(h: str, m: str, s: str, ms: str) -> int:
    """Converts timestamp components to milliseconds, padding ms to 3 digits."""
    ms_padded = (ms + "000")[:3]
    return (int(h) * 3600000) + (int(m) * 60000) + (int(s) * 1000) + int(ms_padded)

def ms_to_timestamp(ms_total: int, use_comma: bool = True) -> str:
    """Converts milliseconds back to standard format: HH:MM:SS,mmm or HH:MM:SS.mmm"""
    hours = ms_total // 3600000
    minutes = (ms_total % 3600000) // 60000
    seconds = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    sep = "," if use_comma else "."
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}{sep}{ms:03d}"

def de_overlap_subtitles(raw_cues: List[Dict]) -> List[Dict]:
    """Resolves overlaps by shifting the start time of the later card forward."""
    if not raw_cues:
        return []
    raw_cues.sort(key=lambda x: x["start_time_ms"])
    resolved: List[Dict] = []
    for cue in raw_cues:
        s, e = cue["start_time_ms"], cue["end_time_ms"]
        if resolved:
            prev_end = resolved[-1]["end_time_ms"]
            if s < prev_end:
                s = prev_end
        if e > s:
            resolved.append({
                "sequence": cue.get("sequence", len(resolved) + 1),
                "start_time_ms": s,
                "end_time_ms": e,
                "text": cue["text"]
            })
    return resolved

def parse_srt(srt_content: str, strict: bool = False) -> Tuple[List[Dict], List[str]]:
    """
    Strict/Lenient SRT parser.
    Handles BOM, CRLF/LF, multiple line text, timing mismatches, and tracks warnings.
    """
    warnings: List[str] = []
    # Strip UTF-8 BOM if present
    text = srt_content.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    
    # Simple block-based parsing instead of regex finditer to guarantee index order
    blocks = text.strip().split("\n\n")
    raw_cues: List[Dict] = []
    
    for block_idx, block in enumerate(blocks):
        lines = [line.strip() for line in block.split("\n") if line.strip()]
        if not lines:
            continue
            
        # Parse index
        seq_num = block_idx + 1
        if lines[0].isdigit():
            seq_num = int(lines[0])
            timing_line_idx = 1
        else:
            timing_line_idx = 0
            
        if timing_line_idx >= len(lines):
            warnings.append(f"Block {block_idx + 1}: Missing timing line.")
            if strict:
                raise ValueError(f"Strict Parse Fail: Missing timing in block {block_idx + 1}")
            continue
            
        timing_line = lines[timing_line_idx]
        match = TIMING_PATTERN.match(timing_line)
        if not match:
            warnings.append(f"Block {block_idx + 1}: Invalid timing format: '{timing_line}'")
            if strict:
                raise ValueError(f"Strict Parse Fail: Invalid timing format in block {block_idx + 1}")
            continue
            
        try:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = match.groups()
            start = ts_to_ms(h1, m1, s1, ms1)
            end = ts_to_ms(h2, m2, s2, ms2)
        except Exception as e:
            warnings.append(f"Block {block_idx + 1}: Failed to parse timestamps.")
            if strict:
                raise ValueError(f"Strict Parse Fail: Timestamp range error in block {block_idx + 1}")
            continue
            
        text_lines = lines[timing_line_idx + 1:]
        cue_text = "\n".join(text_lines).strip()
        
        raw_cues.append({
            "sequence": seq_num,
            "start_time_ms": start,
            "end_time_ms": end,
            "text": cue_text
        })
        
    # Check for timeline sequence and overlapping issues without modifying unless requested
    for i in range(1, len(raw_cues)):
        if raw_cues[i]["start_time_ms"] < raw_cues[i - 1]["end_time_ms"]:
            warnings.append(f"Timing overlap detected between cue {raw_cues[i - 1]['sequence']} and {raw_cues[i]['sequence']}.")
            if strict:
                raise ValueError(f"Strict Parse Fail: Overlapping timings between cue {i} and {i + 1}")

    return raw_cues, warnings

def parse_vtt(vtt_content: str, strict: bool = False) -> Tuple[List[Dict], List[str]]:
    """Lenient WebVTT parser."""
    warnings: List[str] = []
    text = vtt_content.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n")
    
    if not text.startswith("WEBVTT"):
        warnings.append("Missing WEBVTT header prefix.")
        
    blocks = text.strip().split("\n\n")
    raw_cues: List[Dict] = []
    
    for block_idx, block in enumerate(blocks):
        if block.startswith("WEBVTT"):
            continue
        lines = [line.strip() for line in block.split("\n") if line.strip()]
        if not lines:
            continue
            
        # WebVTT cues can optional have names/identifiers
        if "-->" in lines[0]:
            timing_line_idx = 0
            seq_num = block_idx
        elif len(lines) > 1 and "-->" in lines[1]:
            timing_line_idx = 1
            seq_num = lines[0]
        else:
            continue
            
        timing_line = lines[timing_line_idx]
        match = TIMING_PATTERN.match(timing_line)
        if not match:
            continue
            
        try:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = match.groups()
            start = ts_to_ms(h1, m1, s1, ms1)
            end = ts_to_ms(h2, m2, s2, ms2)
        except Exception:
            continue
            
        cue_text = "\n".join(lines[timing_line_idx + 1:]).strip()
        raw_cues.append({
            "sequence": seq_num,
            "start_time_ms": start,
            "end_time_ms": end,
            "text": cue_text
        })
        
    return raw_cues, warnings

def compile_to_srt(cards: List[Dict]) -> str:
    """Compiles timed cards back into valid SRT strings preserving text layout."""
    output = []
    for i, card in enumerate(cards):
        index = card.get("sequence", i + 1)
        ts_start = ms_to_timestamp(card["start_time_ms"], use_comma=True)
        ts_end = ms_to_timestamp(card["end_time_ms"], use_comma=True)
        output.append(f"{index}\n{ts_start} --> {ts_end}\n{card['text']}\n")
    return "\n".join(output)

def compile_to_vtt(cards: List[Dict]) -> str:
    """Compiles timed cards back into WebVTT strings."""
    output = ["WEBVTT\n"]
    for card in cards:
        ts_start = ms_to_timestamp(card["start_time_ms"], use_comma=False)
        ts_end = ms_to_timestamp(card["end_time_ms"], use_comma=False)
        output.append(f"{ts_start} --> {ts_end}\n{card['text']}\n")
    return "\n".join(output)

def ms_to_ass_timestamp(ms_total: int) -> str:
    hours = ms_total // 3600000
    minutes = (ms_total % 3600000) // 60000
    seconds = (ms_total % 60000) // 1000
    cs = (ms_total % 1000) // 10
    return f"{hours}:{minutes:02d}:{seconds:02d}.{cs:02d}"

def compile_to_ass(cards: List[Dict], style_config: Dict = None) -> str:
    if style_config is None:
        style_config = {}
    font_name = style_config.get("FontName", "Arial")
    font_size = style_config.get("FontSize", "48")
    primary_color = style_config.get("PrimaryColour", "&H00FFFFFF")
    outline_color = style_config.get("OutlineColour", "&H00000000")
    back_color = style_config.get("BackColour", "&H00000000")
    margin_v = style_config.get("MarginV", "30")

    ass_header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        "PlayResX: 1920\n"
        "PlayResY: 1080\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
        f"Style: Default,{font_name},{font_size},{primary_color},&H000000FF,{outline_color},{back_color},0,0,0,0,100,100,0,0,1,2,2,2,10,10,{margin_v},1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    events = []
    for card in cards:
        start_ts = ms_to_ass_timestamp(card["start_time_ms"])
        end_ts = ms_to_ass_timestamp(card["end_time_ms"])
        events.append(f"Dialogue: 0,{start_ts},{end_ts},Default,,0,0,0,,{card['text']}")
    return ass_header + "\n".join(events)
