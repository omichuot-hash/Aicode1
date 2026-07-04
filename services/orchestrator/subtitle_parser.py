import re
from typing import List, Dict

# Captures: HH MM SS sep(`,` or `.`) ms (1-3 digits)
TS_CAPTURE = r"(\d{1,2}):([0-5]?\d):([0-5]?\d)[,.](\d{1,3})"
TIMING_PATTERN = re.compile(rf"\s*{TS_CAPTURE}\s*-->\s*{TS_CAPTURE}")

def ts_to_ms(h: str, m: str, s: str, ms: str) -> int:
    """
    Pads milliseconds to 3 digits and converts timestamps components to milliseconds.
    e.g. ms="5" -> 500ms, ms="50" -> 500ms, ms="500" -> 500ms
    """
    ms_padded = (ms + "000")[:3]
    return (int(h) * 3600000) + (int(m) * 60000) + (int(s) * 1000) + int(ms_padded)

def ms_to_timestamp(ms_total: int, use_comma: bool = True) -> str:
    """
    Converts milliseconds back to standard format: HH:MM:SS,mmm or HH:MM:SS.mmm
    """
    hours = ms_total // 3600000
    minutes = (ms_total % 3600000) // 60000
    seconds = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    sep = "," if use_comma else "."
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}{sep}{ms:03d}"

def de_overlap_subtitles(raw_cues: List[Dict]) -> List[Dict]:
    """
    Sorts and resolves overlaps by shifting the start time of the later card 
    forward to the end time of the earlier card. Discards cards that end up 
    having non-positive duration.
    """
    if not raw_cues:
        return []
    
    # Sort by start time
    raw_cues.sort(key=lambda x: x["start_time_ms"])
    
    resolved: List[Dict] = []
    for cue in raw_cues:
        s, e = cue["start_time_ms"], cue["end_time_ms"]
        if resolved:
            prev_end = resolved[-1]["end_time_ms"]
            if s < prev_end:
                # Shift start forward to resolve overlap
                s = prev_end
                
        if e > s:
            resolved.append({
                "start_time_ms": s,
                "end_time_ms": e,
                "text": cue["text"]
            })
            
    return resolved

def parse_srt(srt_content: str) -> List[Dict]:
    """
    Lenient SRT parser. Extracts block timings and text bodies.
    """
    text = srt_content.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")
    raw_cues: List[Dict] = []
    
    matches = list(TIMING_PATTERN.finditer(text))
    for i, m in enumerate(matches):
        try:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
            start = ts_to_ms(h1, m1, s1, ms1)
            end = ts_to_ms(h2, m2, s2, ms2)
        except (ValueError, IndexError):
            continue
            
        body_start = m.end()
        body_end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[body_start:body_end].strip("\n")
        
        # Trim next card's index block number lines
        lines = body.split("\n")
        while lines and lines[-1].strip().isdigit():
            lines.pop()
        cue_text = " ".join(line.strip() for line in lines if line.strip())
        
        if cue_text:
            raw_cues.append({
                "start_time_ms": start,
                "end_time_ms": end,
                "text": cue_text
            })
            
    return de_overlap_subtitles(raw_cues)

def parse_vtt(vtt_content: str) -> List[Dict]:
    """
    Lenient WebVTT parser.
    """
    text = vtt_content.lstrip("﻿").replace("\r\n", "\n").replace("\r", "\n")
    raw_cues: List[Dict] = []
    
    matches = list(TIMING_PATTERN.finditer(text))
    for i, m in enumerate(matches):
        try:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
            start = ts_to_ms(h1, m1, s1, ms1)
            end = ts_to_ms(h2, m2, s2, ms2)
        except (ValueError, IndexError):
            continue
            
        body_start = m.end()
        body_end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[body_start:body_end].strip("\n")
        
        lines = body.split("\n")
        cue_text = " ".join(line.strip() for line in lines if line.strip())
        
        if cue_text:
            raw_cues.append({
                "start_time_ms": start,
                "end_time_ms": end,
                "text": cue_text
            })
            
    return de_overlap_subtitles(raw_cues)

def compile_to_srt(cards: List[Dict]) -> str:
    """
    Compiles timed cards back into valid SRT strings.
    """
    output = []
    for i, card in enumerate(cards):
        index = i + 1
        ts_start = ms_to_timestamp(card["start_time_ms"], use_comma=True)
        ts_end = ms_to_timestamp(card["end_time_ms"], use_comma=True)
        output.append(f"{index}\n{ts_start} --> {ts_end}\n{card['text']}\n")
    return "\n".join(output)

def compile_to_vtt(cards: List[Dict]) -> str:
    """
    Compiles timed cards back into WebVTT strings.
    """
    output = ["WEBVTT\n"]
    for card in cards:
        ts_start = ms_to_timestamp(card["start_time_ms"], use_comma=False)
        ts_end = ms_to_timestamp(card["end_time_ms"], use_comma=False)
        output.append(f"{ts_start} --> {ts_end}\n{card['text']}\n")
    return "\n".join(output)

def ms_to_ass_timestamp(ms_total: int) -> str:
    """
    Converts milliseconds to ASS-specific H:MM:SS.cs timestamp format.
    """
    hours = ms_total // 3600000
    minutes = (ms_total % 3600000) // 60000
    seconds = (ms_total % 60000) // 1000
    cs = (ms_total % 1000) // 10
    return f"{hours}:{minutes:02d}:{seconds:02d}.{cs:02d}"

def compile_to_ass(cards: List[Dict], style_config: Dict = None) -> str:
    """
    Compiles timed cards into a valid ASS (Advanced SubStation Alpha) v4.00+ string representation.
    """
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
