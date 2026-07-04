# FilmAI Studio: Sprint Master Plan & Implementation Phases

This document details the step-by-step engineering plan for FilmAI Studio. The roadmap is split into modular sprints, with each sprint capped at **8–12 source files** to isolate risk and guarantee architectural integrity.

---

## Sprint 3: Translation Memory, Glossary, & Collaboration Locks
*Focus: Foundation of Subtitle Studio Pro.*

- **Objectives:**
  - Build Translation Memory (TM) database caches and Glossary mapping APIs.
  - Implement Redis-based row-level editing locks for concurrent editors.
- **Deliverables:**
  - SQLite/Redis-based TM and glossary repositories.
  - REST endpoints: `POST /api/v1/subtitles/{id}/tm` (add/match segments) and `POST /api/v1/subtitles/{id}/glossary` (lock terms).
  - Row-level lock acquisition middleware.
- **Definition of Done:**
  - `npx tsc --noEmit` compiles without warnings.
  - Sub-5ms database queries for TM fuzzy matching algorithms.
  - >80% coverage on subtitle routers and lock tests.
- **Dependencies:**
  - AI Provider Center, Subtitle Studio base schemas.
- **Estimated Files Affected (8 files):**
  - `services/orchestrator/routes/subtitles.py` (Modify)
  - `services/orchestrator/schemas.py` (Modify)
  - `services/orchestrator/infrastructure/tm_engine.py` (New)
  - `services/orchestrator/infrastructure/glossary_engine.py` (New)
  - `services/orchestrator/infrastructure/lock_manager.py` (Modify)
  - `services/orchestrator/tests/test_subtitle_tm.py` (New)
  - `apps/web/src/app/components/subtitles/GlossaryPanel.tsx` (New)
  - `apps/web/src/app/components/SubtitleEditor.tsx` (Modify)
- **Risk Assessment:**
  - *Risk:* Multiple conflicting glossary rules can trigger logic loops.
  - *Mitigation:* Apply strict priority routing (Glossary overrides TM match).
- **Testing Requirements:**
  - Unit tests verifying fuzzy similarity matching thresholds.
  - Stress tests targeting concurrent lock acquisition.
- **Rollback Strategy:**
  - Disable TM routing hooks; fall back to fresh LLM translation queries.

---

## Sprint 4: Canvas Virtualization & Advanced SubStation Alpha (ASS) Editor
*Focus: Professional Subtitle Timeline & Style Burn-in.*

- **Objectives:**
  - Virtualize horizontal timelines using HTML5 Canvas to support 1,000+ cards at 60fps.
  - Implement ASS karaoke timing tag parsing and compilation.
- **Deliverables:**
  - `<canvas>` based horizontal track viewport.
  - ASS styles coordinator panel supporting coordinates placement and font overrides.
  - Karaoke styling burn-in compilation filters.
- **Definition of Done:**
  - Virtual viewport renders smoothly during horizontal scroll without layout lag.
  - Output subtitle tracks validate against ASS specifications.
- **Dependencies:**
  - Subtitle Timeline base, Timeline Studio.
- **Estimated Files Affected (9 files):**
  - `apps/web/src/app/components/subtitles/SubtitleTimeline.tsx` (Modify)
  - `apps/web/src/app/components/subtitles/AssEditorPanel.tsx` (New)
  - `apps/web/src/app/page.tsx` (Modify)
  - `services/orchestrator/subtitle_parser.py` (Modify)
  - `services/orchestrator/ffmpeg_pipeline.py` (Modify)
  - `services/orchestrator/routes/subtitles.py` (Modify)
  - `services/orchestrator/tests/test_subtitle_ass.py` (New)
  - `packages/ui/src/components/TimelineRuler.tsx` (Modify)
  - `apps/web/package.json` (Verify dependencies)
- **Risk Assessment:**
  - *Risk:* Canvas rendering scale alignment drift during zoom actions.
  - *Mitigation:* Bind viewport coordinates calculation to unified zoom state hook.
- **Testing Requirements:**
  - Canvas scroll FPS benchmark profiles.
  - Integration tests verifying FFmpeg compilation outputs contain correct ASS karaoke headers.
- **Rollback Strategy:**
  - Revert viewport rendering to standard React DOM grids; disable ASS styles.

---

## Sprint 5: Speaker Diarization & Audio-Mapping API
*Focus: Auto-cast Voice Ingestion.*

- **Objectives:**
  - Integrate Pyannote.audio + WhisperX pipelines.
  - Automatically identify speakers in raw audio uploads and map them to Character IDs.
- **Deliverables:**
  - Diarization processor module.
  - `POST /subtitles/{id}/diarize` endpoint returning timestamped speaker clusters.
  - Cast Assigner frontend modal.
- **Definition of Done:**
  - API clusters audio tracks and matches timestamps within 100ms precision limits.
- **Dependencies:**
  - Voice Engine base, Module A (VRAM Sidecars).
- **Estimated Files Affected (10 files):**
  - `services/orchestrator/routes/subtitles.py` (Modify)
  - `services/voice-engine/diarization.py` (New)
  - `services/voice-engine/main.py` (Modify)
  - `services/orchestrator/infrastructure/queue_engine.py` (Modify)
  - `apps/web/src/app/components/subtitles/SpeakerMapModal.tsx` (New)
  - `apps/web/src/app/page.tsx` (Modify)
  - `services/orchestrator/tests/test_diarization.py` (New)
  - `packages/db/src/schema.ts` (Modify)
  - `services/orchestrator/schemas.py` (Modify)
  - `services/voice-engine/tests/test_engine_diarization.py` (New)
- **Risk Assessment:**
  - *Risk:* Pyannote model loading memory spikes causing worker crashes.
  - *Mitigation:* Move Pyannote weights to CPU RAM when idle.
- **Testing Requirements:**
  - Diarization accuracy cluster mapping tests.
  - Mock audio file execution tests verifying output JSON maps correctly.
- **Rollback Strategy:**
  - Disable auto-diarize routers; fall back to manual drag cast mappings.

---

## Sprint 6: Decoupled Sidecars & VRAM Dynamic Manager
*Focus: GPU Resiliency & Model Sandbox.*

- **Objectives:**
  - Isolate ML models into gRPC sidecar services.
  - Build active VRAM threshold offloaders to RAM/Disk.
- **Deliverables:**
  - gRPC service layers for XTTS, Whisper, and Diffusion.
  - Background VRAM supervisor checks.
  - Auto-swapping model weight scripts.
- **Definition of Done:**
  - Workers route calls to sidecars via gRPC.
  - Model weights release VRAM memory instantly when idle hooks fire.
- **Dependencies:**
  - Celery background queue.
- **Estimated Files Affected (10 files):**
  - `services/voice-engine/sidecar_grpc.py` (New)
  - `services/voice-engine/vram_manager.py` (New)
  - `services/orchestrator/infrastructure/logging_engine.py` (Modify)
  - `services/orchestrator/infrastructure/ai_provider_center.py` (Modify)
  - `services/orchestrator/routes/voice.py` (Modify)
  - `services/voice-engine/tests/test_sidecar.py` (New)
  - `services/orchestrator/config.py` (Modify)
  - `services/voice-engine/config.py` (Modify)
  - `services/orchestrator/main.py` (Modify)
  - `docker-compose.yml` (Modify)
- **Risk Assessment:**
  - *Risk:* Dynamic weight load times add latencies under queue spikes.
  - *Mitigation:* Retain baseline preloaded weights for high-priority XTTS pools.
- **Testing Requirements:**
  - Stress testing simulating concurrent Whisper & XTTS load peaks.
  - Memory leak checks verifying PyTorch releases resources.
- **Rollback Strategy:**
  - Revert gateway execution direct to Celery import layers.

---

## Sprint 7: Parallel Stitching & Syllable Speed Stretching
*Focus: Composition Speed & Translation Alignment.*

- **Objectives:**
  - Implement chunk-based split-and-stitch parallel compositions.
  - Build translated audio speed stretching adjustments to prevent timeline collisions.
- **Deliverables:**
  - Parallel composition task wrappers.
  - Syllable count expansion speed ratio calculators.
  - FFmpeg concatenator script wrappers.
- **Definition of Done:**
  - Parallel renders complete in less than 50% of the sequential time on 60s+ files.
  - Audio outputs verify zero stutter or pops at slice stitch regions.
- **Dependencies:**
  - Sprint 4 Virtual Canvas, Render Engine base.
- **Estimated Files Affected (9 files):**
  - `services/orchestrator/infrastructure/queue_engine.py` (Modify)
  - `services/orchestrator/ffmpeg_pipeline.py` (Modify)
  - `services/orchestrator/routes/rendering.py` (Modify)
  - `services/voice-engine/tts_processor.py` (Modify)
  - `services/orchestrator/tests/test_parallel_render.py` (New)
  - `apps/web/src/app/components/subtitles/TimelineStudio.tsx` (Modify)
  - `packages/db/src/schema.ts` (Modify)
  - `services/orchestrator/schemas.py` (Modify)
  - `services/orchestrator/tasks/composition.py` (New)
- **Risk Assessment:**
  - *Risk:* Minor audio glitches at the 15-50ms stitching boundaries.
  - *Mitigation:* Apply overlap-add crossfading algorithms at segment junctions.
- **Testing Requirements:**
  - Boundary audio waveform analysis check.
  - Ratios stretching correctness validation.
- **Rollback Strategy:**
  - Revert timeline rendering to single-thread sequential FFmpeg compilation.
