import re
from typing import List, Dict

# Regex matching SRT timestamps: 00:00:01,120 --> 00:00:03,450
SRT_TIMESTAMP_PATTERN = re.compile(r"(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})")

# Regex matching WebVTT timestamps: 00:00:01.120 --> 00:00:03.450
VTT_TIMESTAMP_PATTERN = re.compile(r"(\d{2}):(\d{2}):(\d{2})\.(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})\.(\d{3})")

def time_to_ms(hours: str, minutes: str, seconds: str, ms: str) -> int:
    return (int(hours) * 3600000) + (int(minutes) * 60000) + (int(seconds) * 1000) + int(ms)

def parse_srt(srt_content: str) -> List[Dict]:
    blocks = smt_split = srt_content.strip().replace("\r\n", "\n").split("\n\n")
    subtitles = []
    
    for block in blocks:
        lines = block.split("\n")
        if len(lines) >= 3:
            match = SRT_TIMESTAMP_PATTERN.match(lines[1])
            if match:
                h1, m1, s1, ms1, h2, m2, s2, ms2 = match.groups()
                start_time = time_to_ms(h1, m1, s1, ms1)
                end_time = time_to_ms(h2, m2, s2, ms2)
                text = " ".join(lines[2:])
                
                subtitles.append({
                    "start_time_ms": start_time,
                    "end_time_ms": end_time,
                    "text": text
                })
    return subtitles

def parse_vtt(vtt_content: str) -> List[Dict]:
    lines = vtt_content.strip().replace("\r\n", "\n").split("\n")
    subtitles = []
    
    current_block = []
    for line in lines:
        if not line.strip() or line.startswith("WEBVTT"):
            if current_block:
                parsed = parse_vtt_block(current_block)
                if parsed and "text" in parsed:
                    subtitles.append(parsed)
                current_block = []
        else:
            current_block.append(line)
            
    if current_block:
        parsed = parse_vtt_block(current_block)
        if parsed and "text" in parsed:
            subtitles.append(parsed)
            
    return subtitles

def parse_vtt_block(lines: List[str]) -> Dict:
    # If the first line is just an index index, slice it
    if len(lines) >= 2:
        ts_line = lines[0]
        text_lines = lines[1:]
        match = VTT_TIMESTAMP_PATTERN.match(ts_line)
        if not match and len(lines) >= 3:
            ts_line = lines[1]
            text_lines = lines[2:]
            match = VTT_TIMESTAMP_PATTERN.match(ts_line)
            
        if match:
            h1, m1, s1, ms1, h2, m2, s2, ms2 = match.groups()
            start_time = time_to_ms(h1, m1, s1, ms1)
            end_time = time_to_ms(h2, m2, s2, ms2)
            text = " ".join(text_lines)
            
            return {
                "start_time_ms": start_time,
                "end_time_ms": end_time,
                "text": text
            }
    return {}
