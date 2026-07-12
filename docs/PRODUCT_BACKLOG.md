# Product Backlog: FilmAI Studio Enterprise Subtitle & Film SaaS

This backlog catalogs all feature items required to build the world's most complete AI Film Studio, prioritising the enterprise subtitle system before transitioning to image and video diffusion.

---

## 1. Critical Backlog Items: Subtitle Studio Enterprise

### 1.1 Analytics & Quality Assurance (Sprint 7)
- **CPS/WPM Analyzer:** Calculate Characters Per Second (CPS) and Words Per Minute (WPM) speed thresholds to indicate reading pacing safety guidelines.
- **Reading Speed Analyzer:** Track color-coded warning icons (red/green) if captions exceed read speed constraints.
- **QC Checker Engine:** Auto-scan cues for grammar, profanity, text overlapping, and minimum/maximum timing gaps.
- **Speaker Color Mapping:** Auto-assign unique subtitle text colors based on identified speaker tags.

### 1.2 Advanced Editing Tools (Sprint 8)
- **Ripple Editing:** Shift subsequent cue timings automatically when a preceding subtitle's duration expands or shrinks.
- **Regex Find/Replace:** Global regex searches across active tracks.
- **Batch Editing:** Group text shifts, casing changes, or bulk glossary applications.
- **Keyboard Shortcuts:** Support timeline navigation, cursor skips, locking/unlocking, and playhead pauses.
- **Undo/Redo History:** Track local editing states.
- **Auto Save:** Periodically commit active cue changes to the local cache.

### 1.3 Translation Agents & Compare (Sprint 9)
- **AI Context-Aware Translation:** Pass scene settings, sluglines, and character profiles to LLM prompts for visual accuracy.
- **Subtitle Compare Column View:** Compare original translation alongside multiple routing options (Gemini vs Claude vs DeepL).
- **Version History & Rollbacks:** Subtitle track revisions audit ledger.

---

## 2. High Priority Backlog Items: Creative Studios & Assets

### 2.1 Asset Library & Media Manager (Sprint 10)
- **S3 Tenant Ingestion:** minio S3 file transfers cataloging.
- **Metadata Transcoding:** Extract media metadata, resolution profiles, and durations.

### 2.2 Story Studio Screenplay Ingestion (Sprint 10.5)
- **Fountain visual editor:** Render professional screenplay layouts directly from Fountain parse sluglines.

### 2.3 Character & Prompt Studio Profiles (Sprint 11)
- **Face visual seed locks:** Lock generation parameters for character consistency.
- **Emotional TTS preset controls:** Sliders for XTTS configurations.

---

## 3. Medium Priority Backlog Items: Video Diffusion & Render

### 3.1 Image & Video Diffusion Studios (Sprint 12)
- **Fal.ai & SDXL adapters:** Render storyboards from script prompts.
- **Video Motion compilers:** Silent shot generation adapters.

### 3.2 Parallel Render Engine (Sprint 12.5)
- **Split-and-Stitch composition:** Concurrent scene composition and FFmpeg concatenation.
