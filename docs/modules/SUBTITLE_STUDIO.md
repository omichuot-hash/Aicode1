# Module Specification: Subtitle Studio (SUBTITLE_STUDIO)

## 1. Purpose
Provides transcription, subtitle alignment, multi-language subtitle translation, and styled timed-text layout generation.

## 2. Features
* Automatic speech-to-text transcription utilizing Whisper.
* Word-level forced timestamp alignment.
* Real-time subtitle editor (allows users to correct misspelled words and shift timing offsets).
* Dynamic subtitle styles (font weight, background boxes, outlines, karaoke-style active word highlighting).
* Multi-lingual subtitle translations.

## 3. User Flow
1. User uploads video/audio or selects a generated dialog timeline.
2. User clicks "Auto Transcribe Subtitles" and selects target language codes.
3. System aligns words and populates the subtitle timing track.
4. User modifies text in the subtitle editor list and edits layout positions on screen.
5. User selects "Burn Subtitles" for hardcoding or exports as `.srt`/`.vtt` file bundles.

## 4. UI Components
* **Transcription Timeline:** Waveform layout displaying subtitle cards synced to playheads.
* **Subtitle Text Editor List:** Vertical card grid holding timing markers and text fields.
* **Subtitle Style Panel:** Card featuring color wheels, font selectors, and positioning grids.

## 5. Database Tables
* `subtitles`: Stores SRT/WebVTT outputs, raw word timestamp indices, and language codes.
* `video_assets`: Connects subtitle records to target video clips.

## 6. API Endpoints
* **POST** `/video-assets/{id}/subtitles/generate` (triggers transcription).
* **PUT** `/subtitles/{id}` (updates subtitle timings and text content).
* **POST** `/subtitles/{id}/translate` (generates matching translation records).

## 7. AI Workflow
* **Forced Alignment (WhisperX):** Combines audio WAV outputs with dialogue scripts to pinpoint millisecond timings for individual words.
* **Translation Agent:** Translates SRT files into target languages while maintaining timestamps and character counts.

## 8. Background Jobs
* **Whisper Transcription Task:** Celery worker running speech-to-text inference on target audio files.
* **Alignment Processor:** Background job matching audio files to text inputs.

## 9. Future Scalability
* Implement streaming transcription WebSockets to generate subtitle previews dynamically as speech is synthesized.
