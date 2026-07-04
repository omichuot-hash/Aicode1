# Module Specification: TTS Engine (TTS_ENGINE)

## 1. Purpose
Manages the text-to-speech inference scheduler, handles sentence chunking, coordinates cloud/local API routing, and applies loudness normalization.

## 2. Features
* Multi-engine router class supporting ElevenLabs, local XTTS v2, and EdgeTTS fallbacks.
* Sentence chunking (prevents autoregressive hallucination on long dialogues).
* Dynamic speech speed adjustment (adjusts duration constraints without changing pitch).
* Peak normalization and loudness leveling (matches professional output targets).

## 3. User Flow
1. Internal worker receives a dialogue rendering task.
2. The engine splits the script text into clean sentences.
3. The router checks API status and targets (routes to ElevenLabs API or local GPU XTTS containers).
4. Workers synthesize audio chunks in parallel, concatenates them, and applies normalization.
5. The final audio clip URL is returned to the timeline.

## 4. UI Components
* **Engine Settings Panel:** Select inputs to configure primary and fallback TTS engines.
* **Tuning Presets Modal:** Dashboard to save speed multiplier configurations.

## 5. Database Tables
* `audio_tracks`: Stores synthesized dialogue metrics and URLs.
* `workspaces`: Verifies API key integrations.

## 6. API Endpoints
* **POST** `/api/v1/tts/generate` (internal endpoint running voice generation).
* **GET** `/api/v1/tts/engines` (list of available cloud and local TTS backends).

## 7. AI Workflow
* **Autoregressive Audio Generation:** Translates text letters and speaker embedding tensors into raw audio waveforms.
* **Tokenizers:** Pre-processes script text strings, cleaning out non-verbal formatting tags.

## 8. Background Jobs
* **Parallel Synthesis Task:** Dispatches individual sentence chunks across worker pools to speed up execution.
* **Loudness Normalizer Task:** Audio processors adjusting volume metrics to hit target -14 LUFS values.

## 9. Future Scalability
* Low-latency streaming outputs (generating and playing dialogue audio chunks as they process).
