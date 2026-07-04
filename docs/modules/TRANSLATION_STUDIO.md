# Module Specification: Translation Studio (TRANSLATION_STUDIO)

## 1. Purpose
Orchestrates multi-lingual cinematic dubbing, dialogue translation, and localized vocal retiming workflows.

## 2. Features
* Automatic dialogue translation preserving cinematic subtext and emotional tone.
* Voice-matching translation (re-synthesizes voice outputs in the target language while maintaining speaker characteristics).
* Dialogue speed adjustments (retiming audio clips to match visual scene boundaries when translated words change length).
* Parallel side-by-side script editor (shows original script text next to translations).

## 3. User Flow
1. User selects a scene dialogue sequence and selects "Translate Workspace".
2. User chooses the target language code (e.g. Spanish - ES, Japanese - JA).
3. The AI translates screenplay text, maintaining character allocations.
4. User validates translation lines and clicks "Generate Localized Audio".
5. The backend generates translated voice clips and retimes them to align with timeline limits.

## 4. UI Components
* **Comparative Editor Grid:** Side-by-side text columns displaying source vs translated dialogue.
* **Duration Indicator:** Visual indicators alerting users if translated dialogue exceeds scene limits.
* **Dialect Configurator:** Dropdowns selecting target accents and cultural localization settings.

## 5. Database Tables
* `scripts`: Maps translated script records to parent script rows.
* `audio_tracks`: Links translated audio files to characters and scenes.

## 6. API Endpoints
* **POST** `/projects/{id}/translate` (translates screenplays).
* **POST** `/scenes/{id}/translation/voice` (triggers voice-matching synthesis in the target language).
* **GET** `/scenes/{id}/translation/status` (fetches translation progress).

## 7. AI Workflow
* **Cinematic Translation Agent:** LLM prompts that convert screenplays to target languages while retaining creative context.
* **Cross-Language Voice Synthesis:** Autoregressive voice cloning engine translating text tokens to sound patterns matching target language profiles.

## 8. Background Jobs
* **Vocal Synthesis Job:** Celery worker generating localized audio tracks.
* **Audio Retiming Job:** FFmpeg time-stretching tasks adjusting speed rates to match original video durations.

## 9. Future Scalability
* Integrate with lip-sync engines to automatically modify video assets to match the translated actor speech patterns.
