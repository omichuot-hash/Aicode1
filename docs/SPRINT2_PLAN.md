# Sprint 2 Implementation Plan: Subtitle Studio & Translation Engine

This document defines the architectural designs and plans for Sprint 2 modules (Subtitle Studio, Subtitle Timeline, Subtitle Editor, Subtitle Parser, Subtitle Import, Subtitle Export, Translation Engine, and AI Provider Integration), reusing the Sprint 1.5 infrastructure.

---

## 1. Reference Repositories Analysis

Based on an audit of the `/references` directory (specifically `OmniVoice-Studio` and `antigravity-awesome-skills`), we identify key subtitle processing patterns:

* **Lenient SRT Parsing (`OmniVoice-Studio`):** SRT files in the wild frequently omit index numbers, use dot `.` milliseconds separators instead of comma `,`, or contain carriage return variants. The parser must pad millisecond strings (e.g. `1.5` -> `500ms`, not `005ms`) and resolve line offsets gracefully.
* **De-overlapping passes:** Subtitle files often contain overlapping cues. The timeline engine should resolve overlaps by adjusting the later cue's start time forward to match the earlier cue's end time, rather than discarding overlaps.
* **Monotonicity Guards:** Timeline mapping must assert that cue end times are strictly after start times, and successive cue start times never go backwards.
* **Timeline Fitting plans:** If video stretching is applied (e.g., matching translated dubbed audio lengths), subtitles must stretch dynamically based on video re-timing plans to prevent text-to-audio drift.

---

## 2. Shared Infrastructure Reuse (Sprint 1.5)

To maintain clean modular boundaries, all Sprint 2 services will leverage the following Sprint 1.5 elements:
* **Configuration Manager:** [config_manager.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/config_manager.py) – Validates files upload size limits and subtitle processing task settings.
* **Structured JSON Logging:** [logging_engine.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/logging_engine.py) – Standardizes subtitle processing logs (redacting sensitive prompt context keys).
* **Global Error Handler:** [error_handler.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/error_handler.py) – Handles timing validation faults and raises structured exceptions.
* **File Storage Layer:** [storage.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/storage.py) – Sanitizes uploaded `.srt` or `.vtt` file paths, checks sizes, and runs safe writes/reads.
* **Event Bus:** [event_bus.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/event_bus.py) – Dispatches events (`subtitle_parsed`, `translation_completed`) to trigger notifications.
* **AI Provider Center:** [ai_provider_center.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/ai_provider_center.py) – Routes script translation calls across prioritized Gemini/OpenAI failover keys.

---

## 3. Module Designs & Database Schemes

### 3.1 Subtitle Parser & Importer/Exporter
* **Location:** `services/orchestrator/subtitle_parser.py` (Extended to support dot timing separators, millisecond padding, and overlap corrections).
* **Database Mapping:** Uses the `Subtitle` and `SubtitleCard` schema definitions.
* **Endpoints:**
  * **POST** `/api/v1/subtitles/import` (Upload SRT/WebVTT file, validate size, run safe storage write, parse, and commit cards to database).
  * **GET** `/api/v1/subtitles/{id}/export` (Retrieve database timed cards, compile them into standard SRT or WebVTT strings, and download).

### 3.2 Subtitle Timeline & Editor (Visual Canvas)
* **Frontend Modules:** React components in `apps/web/src/app/components/subtitles`.
  * **SubtitleTimeline.tsx:** Renders editable timeline visual tracks sync'd with video markers.
  * **SubtitleEditor.tsx:** Editable grid sheets to add, remove, search, and adjust timing cards.
* **Monotonicity guard:** Client-side form controllers prevent saving if start times exceed end times, or if cues go backwards in chronology.

### 3.3 Translation Engine & AI Integration
* **Location:** `services/orchestrator/routes/translation.py` (Uses `TextGenerationAdapter` from AI Provider Center).
* **Workflow:**
  * Translates screenplay scripts or timed subtitle cards batch-by-batch using structured translation prompts.
  * Preserves timestamp indices and bracketed character identifiers during translation.
  * Implements fallback failovers if the primary translation provider is rate-limited.

---

## 4. Verification Plan

### 4.1 Automated Tests
* Create unit tests in `services/orchestrator/tests/test_subtitle_sprint2.py` verifying:
  * Off-spec milliseconds parsing (e.g. `.30` -> `300ms`).
  * Overlapping cues start shifting.
  * Timelines monotonicity checks.
  * Dynamic translation batches compiling.

### 4.2 Manual Verification
* Run visual tests on Next.js timeline editors.
* Verify strict TypeScript compile checks.
