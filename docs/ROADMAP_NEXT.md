# FilmAI Studio: Product Roadmap (Sprints 7 - 9)

This roadmap focuses entirely on upgrading **Subtitle Studio** into a world-class enterprise timed-text translation suite before moving to video generation.

---

## Sprint 7: Subtitle Studio Enterprise - Quality Assurance & Analytics Engine

- **Goal:** Equip subtitle editors with reading speed speedometers, automatic QC checks, and speaker-color mappings.
- **Features:**
  - **CPS/WPM speed gauges:** Live computation of Characters Per Second (CPS) and Words Per Minute (WPM) to warn when reading speed is too high.
  - **QC Quality Control Engine:** Scans cues for time-overlaps, line count warnings, and duration anomalies.
  - **Speaker Color Mapping:** Auto-assign text styling parameters to subtitle cue lines based on diarization speaker labels.
- **Dependencies:** Timeline Studio (Sprint 6), Diarization (Sprint 5).
- **Risks:** Frame-rate lag on canvas renders if calculating text size bounds too frequently.
- **Estimated Effort:** Medium (3 weeks)

---

## Sprint 8: Subtitle Studio Enterprise - Advanced Editing Console

- **Goal:** Develop visual timeline editing tools (Ripple Editing, Regex Search, Batch Edits, Undo History, and Shortcuts).
- **Features:**
  - **Ripple Editing Engine:** Shifts subsequent cues chronologically when previous cards are resized or moved.
  - **Regex Find/Replace:** Quick global term search and replaces.
  - **Batch Time Shifters:** Batch positive/negative offset shifts.
  - **Local Undo/Redo & Auto Save:** State stack manager storing edits.
  - **Hotkeys:** Playback control hooks (`Space` to pause, `Ctrl+S` to save, `Alt+Arrow` to seek).
- **Dependencies:** Subtitle timeline events.
- **Risks:** Timeline desyncs during cascade shifts; overlapping cues if ripple is miscalculated.
- **Estimated Effort:** Medium-High (3.5 weeks)

---

## Sprint 9: Subtitle Studio Enterprise - Translation Agent & Comparison Engine

- **Goal:** Ingest context-aware LLM translations, comparative views, and rollback auditing logs.
- **Features:**
  - **AI Context Translation:** Prompts LLMs with script slugs, character notes, and scene visual parameters.
  - **Comparative translation grids:** Displays Claude, Gemini, and DeepL translations side-by-side.
  - **Version Ledger & Rollback:** Subtitle cue revision list.
- **Dependencies:** AI Provider Center (Sprint 1), Translation Memory database tables.
- **Risks:** Context window overflow during script translation batches; API key timeouts.
- **Estimated Effort:** Medium (3 weeks)
