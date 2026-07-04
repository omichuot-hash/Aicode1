# Changelog: FilmAI Studio Scaffolding & Initial Implementation

All notable changes and architectural steps of the FilmAI Studio project are documented below.

---

## [1.0.0-rc1] - 2026-07-04

### Added
* **Monorepo Scaffolding:** Configured Turborepo workspace layouts (`turbo.json`, `pnpm-workspace.yaml`, `package.json`, `docker-compose.yml`).
* **Database Relational Models:** Created PostgreSQL table models in [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) representing: Users, Workspaces, Projects, Scenes, Characters, Scripts (with pgVector embeddings), Audio, Video, Subtitles, Billing Ledgers, and Audit Logs.
* **API Gateway Foundation:** Configured FastAPI async database connection pools and CORS security wrappers in [main.py](file:///c:/Ai%20studio/services/orchestrator/main.py).
* **JWT Security Utilities:** Written [auth_utils.py](file:///c:/Ai%20studio/services/orchestrator/auth_utils.py) supporting bcrypt password hash matching and Jose JWT encoding/decoding.
* **Core API Routers:**
  * [auth.py](file:///c:/Ai%20studio/services/orchestrator/routes/auth.py) – `/register` (setting defaults), `/login` (issuing bearer tokens), and `/refresh` token renewals.
  * [projects.py](file:///c:/Ai%20studio/services/orchestrator/routes/projects.py) – Projects creation and metadata editor setting validations.
  * [dashboard.py](file:///c:/Ai%20studio/services/orchestrator/routes/dashboard.py) – Aggregate credit ledger summaries.
* **Subtitle Studio API:** [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – timelink editing, parse submissions, and SRT/VTT parser module [subtitle_parser.py](file:///c:/Ai%20studio/services/orchestrator/subtitle_parser.py).
* **Voice Synthesis & Consent:** [voice.py](file:///c:/Ai%20studio/services/orchestrator/routes/voice.py) – preset listing, biometric consent match verification checkpoints (`POST /clone/verify`), and TTS enqueuer adapters.
* **Audio DSP Engine:** [audio_processor.py](file:///c:/Ai%20studio/services/orchestrator/audio_processor.py) – peak audio normalization calculations targeting -1.0 dB peaks and complaint LUFS loudness ranges checks.
* **FFmpeg Builders:** [ffmpeg_pipeline.py](file:///c:/Ai%20studio/services/orchestrator/ffmpeg_pipeline.py) – video shot concatenation commands compilation and hardburn subtitle script strings escapes.
* **Scene Composites Router:** [rendering.py](file:///c:/Ai%20studio/services/orchestrator/routes/rendering.py) – enqueuers and status pollings.
* **LLM Fallback Gateway:** [model_provider.py](file:///c:/Ai%20studio/services/orchestrator/model_provider.py) – priority-list cycle routes failovers.
* **AI Agent Script Parsing:** [ai_agent.py](file:///c:/Ai%20studio/services/orchestrator/ai_agent.py) – screenplay string parsing.
* **Enterprise Operations Router:** [enterprise.py](file:///c:/Ai%20studio/services/orchestrator/routes/enterprise.py) – plugin installers, team invitations (RBAC), and manual credit loaders.
* **Cinematic Dashboard Web App:** Next.js 15 UI portal including panels for:
  * Multitrack editing timeline (video, audio, and subtitle layers) and video playback monitors in [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx).
  * Comparative translations column widget.
  * Presets Voice Library sliders and cloning recorders inputs.
  * Admin limits configs override panel.
* **Platform Unit Testing:**
  * [test_auth.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_auth.py) – JWT expirations.
  * [test_subtitles.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitles.py) – SRT/WebVTT parsing structures.
  * [test_audio.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_audio.py) – LUFS compliance.
  * [test_ffmpeg.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_ffmpeg.py) – Concatenation parameters.
  * [test_providers.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_providers.py) – Fallback priorities.

### Fixed & Refactored
* **TS optional checks:** Corrected transcript property mapping checks inside client select menus.
* **WebVTT Parsing loops:** Patched [subtitle_parser.py](file:///c:/Ai%20studio/services/orchestrator/subtitle_parser.py) to ignore empty dictionary elements.

### Security
* **Keys Encryption:** symmetric base64 token obfuscation prior to DB write actions.
* **Biometric phrase verification:** consent validation triggers enqueued before custom prints generation.
* **Stateless Gateway design:** enqueued tasks status metrics handled in Redis caches.

### Refactored (Senior Staff Audit)
* **Cryptographic Security:** Upgraded AI Provider credentials symmetric key storage from simple base64 encoding to production-grade **Fernet AES-256 symmetric encryption** derived from the JWT secret parameters.
* **Database Performance:** Optimized list projects endpoint querying routines by replacing sequential requests with a single joined query, reducing network round-trips.
* **API Error Quality:** Registered global exception handlers intercepting Starlette HTTP errors, validation mismatches, and unhandled exceptions to return unified `{ "error_code", "message", "details" }` formats.
* **Clean Architecture & SOLID principles:** Modularized dashboard views by splitting authentication forms and global navigators into separate, isolated TypeScript component files (WorkspaceHeader and LoginForm), improving separation of concerns.

---

## [1.5.0] - 2026-07-04

### Added (Sprint 1.5 - Shared Infrastructure)
* **Configuration & Environment Manager:** [config_manager.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/config_manager.py) – Manages runtime environment profile schemas (`development`, `production`, `test`) and settings type validations.
* **Structured Logging Engine:** [logging_engine.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/logging_engine.py) – Custom JSON log formatter with dynamic sensitive parameters scrubbing (e.g. passwords, API keys).
* **Global Error Handler:** [error_handler.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/error_handler.py) – Platform-wide custom exception classes (`StudioException`, `ValidationException`, `ResourceLockedException`, `InsufficientCreditsException`) and global handlers formatting errors into the unified `{ error_code, message, details }` JSON shape.
* **File Storage Layer & Upload Service:** [storage.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/storage.py) – Abstraction layer supporting size constraints verification, checksum calculations, and Local filesystem fallback.
* **Background Job Queue:** [queue_engine.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/queue_engine.py) – Mock queue broker running jobs in background tasks, capturing failures, and scheduling retry executions with exponential backoffs (delay = `2 ** attempt`).
* **AI Provider Abstraction Layer:** [ai_provider_center.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/ai_provider_center.py) – Standardized adapters interfacing with text completions, speech synthesis, and vision storyboard diffusion models.
* **Plugin Loader:** [plugin_loader.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/plugin_loader.py) – Dynamically scans plugin directory folders, imports custom Python modules, and fires registered hooks (`pre_render`, `post_render`, `pre_tts`, `post_tts`).
* **Event Bus & Notification Service:** [event_bus.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/event_bus.py) – Decoupled Event Publisher/Subscriber broker routing message hooks and generating user alerts logs.
* **Health & Diagnostics Checks:** [health.py](file:///c:/Ai%20studio/services/orchestrator/routes/health.py) – Diagnostics route querying active queue lengths, PostgreSQL connections latency, disk allocations, and RAM footprints.
* **Infrastructure Unit Tests:** [test_infra.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_infra.py) – Verifies logs redactions, uploads sizes, task backoff schedules, and diagnostics routes.

---

## [2.0.0] - 2026-07-04

### Added (Sprint 2 - Subtitle Studio & Translation Engine)
* **Lenient Subtitle Parser:** [subtitle_parser.py](file:///c:/Ai%20studio/services/orchestrator/subtitle_parser.py) – Custom parser with lenient milliseconds padding, dot timing separator supports, and automatic de-overlapping shifts.
* **Import & Export Router:** [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – Safe storage upload integration and multi-format exporters (SRT, WebVTT, JSON).
* **Translation Engine:** [translation.py](file:///c:/Ai%20studio/services/orchestrator/routes/translation.py) – Batched LLM script translation module incorporating decrypted API keys failover gateways.
* **Visual Subtitle Timeline:** [SubtitleTimeline.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTimeline.tsx) – Custom Next.js timeline track display.
* **Interactive Subtitle Editor:** [SubtitleEditor.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleEditor.tsx) – Grid timeline card editor with monotonicity timing checks.
* **Sprint 2 Unit Tests:** [test_subtitle_sprint2.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_sprint2.py) – Runs parsing formatting validations and mock export endpoint tests.
* **QA & Architecture Audit Fixes:** Refactored fragile index checks in [test_ffmpeg.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_ffmpeg.py), patched prompt triggers in [model_provider.py](file:///c:/Ai%20studio/services/orchestrator/model_provider.py) to catch mock OpenAI faults, corrected database schema mappings in [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py), and created the Sprint 2 review document [SPRINT2_REVIEW.md](file:///c:/Ai%20studio/docs/SPRINT2_REVIEW.md).

---

## [2.5.0] - 2026-07-04

### Added (Sprint 2.5 - Subtitle Studio Polish)
* **SubtitleTimeline rewrite:** [SubtitleTimeline.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTimeline.tsx) – Full drag-and-drop cue repositioning with left/right resize handles, snap-to-100ms grid (`Alt` bypass for free-form), playhead at `currentTimeMs`, dynamic ruler labels, zoom +/− buttons (20–500 px/s), `ResizeObserver` scale, and WCAG `aria` labels.
* **SubtitleEditor major upgrade:** [SubtitleEditor.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/SubtitleEditor.tsx) – Virtual scroll (only ~12 DOM nodes at a time, `CARD_HEIGHT=52px`), undo/redo from `useSubtitleHistory`, hybrid dirty-set autosave (`PATCH` for ≤5 dirty cues, `PUT` for structural ops), search & replace toolbar with match counter and case-sensitive toggle, batch time-shift panel, keyboard shortcuts (`Ctrl+Z/Y/F`, `Alt+N`, `Escape`), multi-file drop zone with `MergePreviewModal`, full WCAG `aria-label` attributes.
* **useSubtitleHistory hook:** [useSubtitleHistory.ts](file:///c:/Ai%20studio/apps/web/src/app/hooks/useSubtitleHistory.ts) – Undo/redo (50-step cap) with RFC 6902-style diff-based `sessionStorage` persistence (survives refresh, ~60 bytes/edit vs ~200KB full snapshot, 2MB cap with eviction).
* **useDebounce hook:** [useDebounce.ts](file:///c:/Ai%20studio/apps/web/src/app/hooks/useDebounce.ts) – Reusable trailing-edge debounce hook.
* **jsonPatch utility:** [jsonPatch.ts](file:///c:/Ai%20studio/apps/web/src/app/utils/jsonPatch.ts) – Lightweight RFC 6902 diff/patch engine (no external deps, ~80 lines) powering the history compression.
* **MergePreviewModal component:** [MergePreviewModal.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/MergePreviewModal.tsx) – Keyboard-navigable merge confirmation dialog (Enter/Escape) showing per-file cue counts, merged result stats, duration range, and overlap warnings.
* **Backend schema hardening:** [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – `PUT /{id}` now validates via `SubtitleUpdateRequest` Pydantic schema; new `POST /{id}/shift` rejects negative-timestamp shifts; new `PATCH /{id}/card/{index}` for single-cue autosave.
* **Subtitle Pydantic schemas:** [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py) – Added `SubtitleCardSchema`, `SubtitleUpdateRequest`, `SubtitleShiftRequest`.
* **Sprint 2.5 backend tests:** [test_subtitle_sprint2.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_sprint2.py) – 4 new test cases: positive shift, negative-clamp rejection, single-card PATCH, schema validation.
* **Test suite:** 30/30 passing (up from 26).

### Fixed (Sprint 2.5 Completion & Integration)
* **jsonPatch utility type cast:** Fixed compilation error TS2352 in [jsonPatch.ts](file:///c:/Ai%20studio/apps/web/src/app/utils/jsonPatch.ts) by casting to `any` during dynamic cue modifications.
* **Frontend page integration:** Wired playhead state (`currentTimeMs`), active cue indices (`selectedSubtitleIndex`), timing change callback (`handleCardChange`), and target `subtitleId` into the `<SubtitleTimeline>` and `<SubtitleEditor>` component invocations inside [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx).

---

## [3.1.0] - 2026-07-04

### Added (Sprint 3.1 - Translation Memory, Glossary, & Collaboration Locks)
* **Translation Memory (TM) Engine:** [tm_engine.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/tm_engine.py) – Persistence database matching source lines to target translations using difflib fuzzy scoring algorithms.
* **Glossary Engine:** [glossary_engine.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/glossary_engine.py) – Lock key terminologies (e.g. character names) and enforce boundaries replacements on translated lines.
* **Lock Manager:** [lock_manager.py](file:///c:/Ai%20studio/services/orchestrator/infrastructure/lock_manager.py) – Redis row lock coordinator with dynamic local in-memory fallback.
* **REST Endpoints:** Added routes for TM, Glossary, and Cue row locks to [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py).
* **React Glossary Panel Component:** [GlossaryPanel.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/GlossaryPanel.tsx) – Form interface allowing users to register terms locks and view active mapping limits.
* **Row-Level Editor Locks:** [SubtitleEditor.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/SubtitleEditor.tsx) – Integrates Glossary panels, binds focusing events to locking APIs, and blocks editing if locked by other editors.
* **Sprint 3.1 tests:** [test_subtitle_tm.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_tm.py) – Integration testing TM exact/fuzzy matches, glossary replacements, and concurrent lock races.
* **Test suite:** 33/33 passing (up from 30).

---

## [4.0.0] - 2026-07-04

### Added (Sprint 4 - Canvas Virtualization & ASS Styling)
* **HTML5 Canvas Subtitle Timeline:** [SubtitleTimeline.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTimeline.tsx) – Replaces standard DOM timeline items with a virtualized `<canvas>` context, rendering ruler ticks, playheads, and selections at 60fps.
- **ASS Styling panel:** [AssEditorPanel.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/AssEditorPanel.tsx) – Consoles overrides for fonts family, colors, sizes, and vertical margins.
- **ASS v4.00+ Compiler:** [subtitle_parser.py](file:///c:/Ai%20studio/services/orchestrator/subtitle_parser.py) – Compiles cue entries into ASS subtitles format including custom styling headers.
- **FFmpeg Subtitle Overlay Filter:** [ffmpeg_pipeline.py](file:///c:/Ai%20studio/services/orchestrator/ffmpeg_pipeline.py) – Routes through the `ass=` filter if subtitle files end with `.ass`.
- **API export endpoint styling parameters:** [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – Allows custom parameters to override style selections during subtitle track exports.
- **Sprint 4 tests:** [test_subtitle_ass.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_ass.py) – Unit tests for centiseconds conversions, ASS compilations, and FFmpeg filter selections.
- **Test suite:** 36/36 passing (up from 33).

---

## [5.0.0] - 2026-07-04

### Added (Sprint 5 - Speaker Diarization & Audio Mapping)
* **Pyannote Speaker Diarization:** [diarization.py](file:///c:/Ai%20studio/services/voice-engine/diarization.py) – Simulated audio segmentation mapping voice samples to speaker IDs within 100ms precision limits.
- **Voice Engine sidecar REST endpoints:** [main.py](file:///c:/Ai%20studio/services/voice-engine/main.py) – Exposes `POST /diarize` inside the decoupled `voice-engine` service running on port 8002.
- **REST Gateway endpoints mapping:** [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – Exposes `POST /subtitles/{id}/diarize` communicating with sidecar service.
- **Pydantic schemas validation:** [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py) – Adds `DiarizationSegment` and `DiarizationJobResponse` verification models.
- **React Cast Assigner modal:** [SpeakerMapModal.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SpeakerMapModal.tsx) – Premium modal console allowing users to assign detected speaker timelines to character profiles.
- **Timeline mappings triggers:** [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) – Binds diarization button trigger flows and layout mapping parameters.
- **Sprint 5 tests:** [test_diarization.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_diarization.py) – Unit and endpoint validation checks for diarization segment outputs.
- **Test suite:** 38/38 passing (up from 36).

---

## [6.0.0] - 2026-07-04

### Added (Sprint 6 - Multitrack Sequencer & Asset Library)
* **Chronological Canvas Multitrack Timeline:** [SubtitleTimeline.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTimeline.tsx) – Re-engineered the HTML5 Canvas timeline sequencer to render parallel horizontal tracks for Subtitles, Video Shot Blocks, and Dialogue Audio.
- **Media Asset Library Schema:** [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) – Declared the Drizzle ORM model definition for the multi-tenant `media_assets` catalog.
- **SQLAlchemy DB model mapping:** [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py) – Registered the SQLAlchemy `MediaAsset` model layout.
- **Pydantic validation schemas:** [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py) – Added `MediaAssetCreate` and `MediaAssetResponse` schemas.
- **API Projects Asset endpoints:** [projects.py](file:///c:/Ai%20studio/services/orchestrator/routes/projects.py) – Exposes `POST /projects/{id}/assets` (asset registry) and `GET /projects/{id}/assets` (assets query lists).
- **Workspace Asset Library sidebar panel:** [AssetSidebar.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/AssetSidebar.tsx) – Premium dark-themed sidebar allowing users to upload project reference files and click/drag elements directly onto the multitrack timeline sequencer.
- **Wired Page layout controllers:** [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) – Placed the asset sidebar next to the ingestion form and connected track states.
- **Sprint 6 tests:** [test_assets.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_assets.py) – Integration tests validating workspace permission borders on media uploads.
- **Test suite:** 39/39 passing (up from 38).



