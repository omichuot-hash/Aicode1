# Pipeline Execution Workflows

This document outlines the step-by-step processing workflow of FilmAI Studio, detailing how textual concepts evolve into stitched video files.

## 1. End-to-End Execution Flow Chart

```mermaid
flowchart TD
    A[User Concept / Draft Screenplay] --> B[1. Screenplay Assistant LLM]
    B -->|Generates formatted markdown script| C[2. Script Parser]
    C -->|Extracts dialogs, characters, environments| D[3. Scene Orchestrator]
    
    D -->|Audio Pipeline| E[4. TTS & Voice Cloning Engine]
    D -->|Visual Pipeline| F[5. Storyboard & Video Diffusion Engine]
    
    E -->|Generates dialogue track file| G[6. Timeline Compositor]
    F -->|Generates video sequences| G
    
    G -->|Generates Subtitles| H[7. Subtitle Syncer]
    H -->|FFmpeg stitching & burning| I[8. Final MP4 Render File]
```

## 2. Step-by-Step Stage Actions

### Stage 1: Script Ingestion & Parsing
* **Input:** Raw text input or an uploaded screenwriting file (.fountain).
* **Action:** The Orchestrator runs the text through an LLM parser.
* **Output:** A structured JSON object containing:
  * Characters list.
  * Scene settings (slugline settings e.g., Day vs Night, Location).
  * Dialogue lines associated with specific character IDs.
  * Descriptive action cues indicating scene tone.

### Stage 2: Character Voice Profiling
* **Input:** Detected character names.
* **Action:** The system checks if character profiles exist. If missing:
  * Creates character record.
  * Assigns default voice models or prompts user for voice sample enrollment.

### Stage 3: Audio & Video Synthesis (Parallel Tracks)
To maximize throughput, the system executes these background tasks in parallel:
* **Audio Track:** Dialogue text is sent to the TTS/voice cloning engine, which renders a high-quality WAV file.
* **Video Track:** Scene visual cues are parsed into storyboard image prompts, which are sent to the image/video diffusion models to output high-resolution MP4 clips (3-4 seconds per segment).

### Stage 4: Timeline Alignment & Subtitles
* **Input:** Generated dialogue tracks and video sequences.
* **Action:** The system parses the dialogue track timestamps to create word-level alignment, producing `.srt` and `.vtt` formats.
* **Output:** Visual layouts showing video overlay, audio layers, and burned subtitles coordinates.

### Stage 5: Final Rendering (Stitching)
* **Input:** Audio, video, background music, and subtitle streams.
* **Action:** The system initiates a worker script that:
  * Concatenates sequential video segments.
  * Overlays dialogue voice tracks and optional sound effects.
  * Compresses and outputs the video using standard codes (H.264/AAC MP4).

---

## 3. Retries & Recovery Logic
1. **API Timeout (Provider down):** If a third-party API (e.g. ElevenLabs, Runway) fails, the worker immediately falls back to secondary endpoints or local backup models (e.g. local XTTS, Stable Video Diffusion).
2. **Rate Limits:** We use Redis-backed rate-limiters with exponential backoff configurations (retries at `t=2s, 8s, 32s`).
3. **Dirty Interruption:** If a worker node crashes mid-render, the task queue detects heart-beat timeout, resets task status to `pending`, and redistributes it to an available worker.
