# Product Backlog: FilmAI Studio SaaS Platform

This backlog indexes all identified feature items required to elevate FilmAI Studio into a production-ready enterprise filmmaking platform.

---

## 1. Critical Backlog Items

### 1.1 Timeline Studio: Multitrack Canvas Sequencer
- **Description:** Build a chronological timeline editor containing parallel tracks for video shots, dialogue audio tracks, background music tracks, and subtitle tracks.
- **Components Affected:** `apps/web/src/app/components/subtitles/SubtitleTimeline.tsx`, `packages/ui`
- **Implementation Complexity:** High
- **Target Release:** Sprint 6

### 1.2 Render Engine: Split-and-Stitch Parallel Renders
- **Description:** Implement a parallel compositor that splits the active timeline tracks by scene, renders video segments concurrently on different workers, and stitches them using FFmpeg.
- **Components Affected:** `services/orchestrator/ffmpeg_pipeline.py`, `services/orchestrator/tasks/composition.py`
- **Implementation Complexity:** Medium-High
- **Target Release:** Sprint 6.5

### 1.3 Media Diffusion: Image & Video Diffusion Studios
- **Description:** Connect adapters to external Fal.ai / SDXL APIs and local diffusion models. Support seed lock retention to enforce character face consistency.
- **Components Affected:** `services/video-render`, `apps/web/src/app/page.tsx`
- **Implementation Complexity:** High
- **Target Release:** Sprint 7

### 1.4 Asset Library: S3 Multi-Tenant Cataloging
- **Description:** Catalog uploaded and generated media items with absolute workspace tenant borders, format index parsing, and metadata database tags.
- **Components Affected:** `services/orchestrator/routes/assets.py`, `packages/db/src/schema.ts`
- **Implementation Complexity:** Medium
- **Target Release:** Sprint 7.5

---

## 2. High Priority Backlog Items

### 2.1 Character Studio: Cast Vector Profiles & Voice Presets
- **Description:** Extend character records to save facial vector embeddings (for image consistency) and emotional preset configurations (for XTTS dialog generation).
- **Components Affected:** `services/voice-engine/cloning.py`, `packages/db/src/schema.ts`
- **Implementation Complexity:** Medium
- **Target Release:** Sprint 8

### 2.2 Prompt Studio: Camera Transitions DSL & Versioning
- **Description:** Standardize visual slugline modifiers using YAML templates storing settings for camera angles, transitions, and genre elements.
- **Components Affected:** `packages/agent-sdk`, `prompts/`
- **Implementation Complexity:** Medium
- **Target Release:** Sprint 8.5

### 2.3 Subtitle Pro: AI Context-Aware Translations & Comparative Views
- **Description:** Optimize subtitle translations by passing visual prompts and character settings to LLMs. Display comparisons side-by-side.
- **Components Affected:** `apps/web/src/app/components/subtitles/SubtitleEditor.tsx`, `services/orchestrator/routes/translation.py`
- **Implementation Complexity:** Medium
- **Target Release:** Sprint 9

---

## 3. Medium Priority Backlog Items

### 3.1 Workflow Engine: Visual DAG Pipeline Scheduler
- **Description:** Build a graph automation scheduler allowing workspaces to execute custom DAG steps.
- **Components Affected:** `services/orchestrator/infrastructure/queue_engine.py`
- **Implementation Complexity:** High
- **Target Release:** Sprint 9.5

### 3.2 Plugin Marketplace: Sandboxed Sidecar Registrations
- **Description:** Add third-party tool registers via UNIX sockets or WASM process sandboxes.
- **Components Affected:** `packages/agent-sdk`, `services/orchestrator/routes/plugins.py`
- **Implementation Complexity:** High
- **Target Release:** Sprint 10

---

## 4. Nice to Have Backlog Items

### 4.1 Enterprise Integrations: SAML SSO & SCIM Directory Sync
- **Description:** Standardize enterprise identity validation and automated membership controls.
- **Components Affected:** `services/orchestrator/routes/auth.py`
- **Implementation Complexity:** Medium
- **Target Release:** Sprint 10.5
