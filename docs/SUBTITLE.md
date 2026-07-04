# Subtitle & Transcription Processing Specification

This document details the subtitle generation standards, forced alignment mechanisms, translation capabilities, and visual overlay styling filters for FilmAI Studio.

## 1. Subtitle Formats & Timed Text
The platform outputs subtitles in three standard formats:
* **WebVTT (`.vtt`):** Primary format used for browser-based video playback. Supports styling metadata.
* **SubRip (`.srt`):** Exportable standard format used by offline media players.
* **Timed JSON:** Internal representation containing word-by-word timestamp indices:

```json
[
  {
    "word": "Danger",
    "start_time": 0.12,
    "end_time": 0.54
  },
  {
    "word": "ahead,",
    "start_time": 0.58,
    "end_time": 0.95
  }
]
```

## 2. Forced Alignment Engine
To align spoken audio with script dialogue text, the system uses two pipelines:
1. **TTS Output Timestamps:** When using Cloud APIs (e.g., ElevenLabs) or local XTTS, the model returns character-level or word-level offsets directly in the API response.
2. **Audio Alignment (Whisper):** For custom audio uploads or legacy tracks, the service routes audio and dialogue strings to a local **Whisper-timestamped** model to calculate exact word start and end metrics.

## 3. Localization & Translation
* **Multilingual Generation:** The Orchestrator leverages the translation capabilities of LLMs (Gemini/OpenAI) to translate screenplay text before voice synthesis.
* **SRT Translation:** Subtitles can be dynamically translated after rendering to generate multi-language subtitle tracks (`en.srt`, `es.srt`, `fr.srt`, etc.) without needing to re-synthesize the voice track.

## 4. Visual Subtitle Burning (FFmpeg)
For final MP4 exports, users can choose to burn subtitles directly into the video stream. We use FFmpeg's `drawtext` and `subtitles` filters to render premium captions (e.g. customized font, background box, active word highlight):

```bash
ffmpeg -i input.mp4 -vf "subtitles=subs.srt:force_style='FontName=Montserrat,FontSize=16,PrimaryColour=&H00FFFFFF,Outline=1,Shadow=1'" -c:a copy output.mp4
```

### Supported Styles
* **Font Selection:** Montserrat, Inter, Roboto, Outfit.
* **Highlights:** Karaoke-style active word highlighting based on word-level JSON timestamps.
* **Positioning:** Top, Middle, Bottom adjustments.
