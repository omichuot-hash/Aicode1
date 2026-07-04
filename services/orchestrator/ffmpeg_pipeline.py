import os
from typing import List

def build_concat_command(video_paths: List[str], output_path: str) -> List[str]:
    """
    Constructs an FFmpeg command to concatenate multiple video files.
    """
    if not video_paths:
        raise ValueError("Video paths list cannot be empty")
        
    cmd = ["ffmpeg", "-y"]
    # Inputs listing
    for path in video_paths:
        cmd.extend(["-i", path])
        
    # Build filtergraph parameter mapping concat
    input_count = len(video_paths)
    filter_complex = "".join(f"[{i}:v][{i}:a]" for i in range(input_count))
    filter_complex += f"concat=n={input_count}:v=1:a=1[outv][outa]"
    
    cmd.extend([
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        "-map", "[outa]",
        "-c:v", "libx264",
        "-c:a", "aac",
        output_path
    ])
    return cmd

def build_audio_overlay_command(video_path: str, audio_path: str, output_path: str) -> List[str]:
    """
    Constructs an FFmpeg command to mix a dialogue audio track onto a video clip.
    """
    return [
        "ffmpeg", "-y",
        "-i", video_path,
        "-i", audio_path,
        "-filter_complex", "[0:a][1:a]amix=inputs=2:duration=first[outa]",
        "-map", "0:v",
        "-map", "[outa]",
        "-c:v", "copy", # Copy video stream without re-encoding to preserve quality and VRAM limits
        "-c:a", "aac",
        output_path
    ]

def build_subtitle_overlay_command(video_path: str, srt_path: str, output_path: str) -> List[str]:
    """
    Constructs an FFmpeg command to hardburn subtitle text tracks (supports both SRT and ASS).
    """
    # Normalize path formatting for FFmpeg subtitle filter parser constraints (escapes colons)
    normalized_path = srt_path.replace("\\", "/").replace(":", "\\:")
    is_ass = srt_path.lower().endswith(".ass")
    sub_filter = f"ass={normalized_path}" if is_ass else f"subtitles={normalized_path}"
    
    return [
        "ffmpeg", "-y",
        "-i", video_path,
        "-vf", sub_filter,
        "-c:a", "copy",
        output_path
    ]
