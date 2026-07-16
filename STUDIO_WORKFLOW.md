# Studio Production Workflows: FilmAI Studio Enterprise

This document describes the core digital content localization and film production workflows supported by the FilmAI Studio Enterprise platform.

---

## 1. Subtitle Localization Workflow

FilmAI Studio is tailored for rapid Chinese-to-Vietnamese translation and subtitle rendering. The core timed-text localization workflow runs as follows:

```mermaid
sequenceDiagram
    participant User as Subtitle Editor
    participant FE as Next.js Web App
    participant BE as FastAPI Orchestrator
    participant DB as SQLite Database
    participant AI as AI Provider Center (Gemini/OpenAI)

    User->>FE: Ingest Subtitle file (.srt, .vtt, .ass)
    FE->>BE: POST /api/v1/subtitles/upload
    BE->>BE: Run subtitle_parser.py
    BE->>DB: Save track and parsed timed cues (timestamps_json)
    BE-->>FE: Return parsed metadata status
    User->>FE: Configure Profile (e.g. Cultivation) & click Translate All
    FE->>BE: POST /api/v1/translation-jobs (start background worker)
    BE->>DB: Read cues & check Translation Memory Similarity
    alt Match >= 0.85
        BE->>DB: Retrieve matching TM translation
    else No TM match
        BE->>BE: Run preprocessing (protect dictionary terms)
        BE->>AI: Send structured stylistic prompts
        AI-->>BE: Return Vietnamese text
        BE->>BE: Run postprocessing (restore terms and placeholders)
        BE->>DB: Add translation record to TM
    end
    BE->>DB: Update track timestamps_json & compile SRT/VTT contents
    BE->>DB: Mark TranslationJob as Completed (progress = 1.0)
    FE->>BE: Poll /api/v1/translation-jobs/{id} -> completed
    FE->>BE: GET /api/v1/subtitles/{track_id}/cues
    BE-->>FE: Return cues containing translated_text
    FE->>User: Re-render Subtitle Timeline Editor with Vietnamese text
    User->>FE: Make manual edits & click Export
    FE->>BE: POST /api/v1/subtitles/{track_id}/export?format=srt
    BE-->>FE: Return compiled subtitle download file stream
```

---

## 2. Creative Voice & Script Translation Workflow

FilmAI Studio supports multi-character dialogue generation:
1. **Script Ingestion**: Users can draft Fountain screenplays or auto-convert imported subtitles into screenplay scenes.
2. **Character & Voice Assignment**: Users build characters under the Character Studio and map individual voice profiles (Stability, Pitch, Accent presets).
3. **Voice Over Generation**: The voice studio enqueues TTS generation jobs to synthesize localized dialogue audio files. Cues are dynamically synchronized to match subtitle timestamps.
4. **Export**: Users download localized SRT files along with synchronized multi-character dialogue WAV files.
