# Master Development Roadmap

This document outlines the step-by-step engineering plan for FilmAI Studio, partitioned across five distinct phases. Each phase specifies deliverables for every layer of our system architecture.

---

## Phase 1: Platform Foundation & Core Setup

### Features
* User authentication and authorization (registration, login, token refresh).
* Workspace/Tenant initialization (organization-level resource isolation).
* Projects Dashboard (create, view, delete projects, set aspect ratios).

### Database
* Set up relational PostgreSQL database with `pgvector` extension enabled.
* Schema Creation: `users`, `workspaces`, `projects`, and `billing_ledger` tables.
* Configure **Alembic** migrations and Drizzle DB mappings.

### API
* **POST** `/api/v1/auth/register` (user signup).
* **POST** `/api/v1/auth/login` (retrieve JWT).
* **GET/POST** `/api/v1/projects` (workspace projects fetch and creation).

### Frontend
* Monorepo routing layout (Next.js 15 App Router).
* Dark-themed login pages, workspace selector UI, and project creation templates.
* API request handler wrapper (Axios client with automatic JWT token insertion).

### Backend
* FastAPI gateway base router setup.
* JWT bearer token validation and tenant scoping middleware.
* Error-handling middleware with standardized JSON output.

### AI
* Set up core Agent SDK configuration.
* Primary integration with Google Gemini developer API wrapper.
* API connection preflight health check modules.

### Testing
* Pytest suites validating auth middleware and tenant scoping constraints.
* Vitest component testing validating login interfaces.

### Deployment
* Docker Compose file spinning up local PostgreSQL and Redis containers.
* Set up global Turborepo workflows for linting, typing, and testing checks.

---

## Phase 2: Screenplay & Dialogue Assistant

### Features
* Script ingestion (Markdown text area and `.fountain` file uploads).
* Screenplay parsing (detection of locations, characters, scene boundaries, and dialogues).
* Scene-level editor locking (locking active scene to prevent concurrent editor conflicts).
* Character mapping profiles management.

### Database
* Schema Creation: `scenes`, `characters`, and `scripts` tables.
* HNSW vector indexing on the `scripts` screenplay embeddings columns.

### API
* **POST** `/api/v1/projects/{id}/script` (upload and parse screenplay).
* **GET/POST** `/api/v1/projects/{id}/characters` (fetch/update character profiles).
* **POST** `/api/v1/scenes/{id}/lock` & `/api/v1/scenes/{id}/unlock` (lock states).

### Frontend
* Split-pane Studio Workspace layout: screenplay text editor on left, scene cards list on right.
* Character directory sidebar panel showing avatars, gender roles, and voice status.
* WebSocket listener capturing scene lock releases in real-time.

### Backend
* Regex-based `.fountain` format screenplay parsing library.
* Redis-based lock manager handling lock acquisitions and automatic TTL expiration.

### AI
* Screenplay Analysis Agent (extracts character descriptions and scene directions using Gemini-1.5-flash).
* Character profile embedding generator (creating personality latents to guide dialog tone).

### Testing
* Screenplay parsing unit tests against complex formatting styles.
* Mock client scripts testing WebSocket lock retention and lock timeout releases.

### Deployment
* File storage caches configuration for storing raw uploaded scripts.

---

## Phase 3: Speech Synthesis & Voice Cloning

### Features
* Voice profile enrollment (user uploads speaker voice clips).
* Text-To-Speech dialog generation (voice synthesis assigned per script line).
* Interactive audio wave preview (editors play dialogue segments directly on the script timeline).

### Database
* Schema Creation: `audio_tracks` table holding file URLs and generation metrics.
* Added `voice_profile_signatures` and consent signature status columns to `characters`.

### API
* **POST** `/api/v1/characters/{id}/voice-sample` (upload clean enrollment files).
* **POST** `/api/v1/scenes/{id}/audio/generate` (synthesize dialogues).
* **GET** `/api/v1/audio-tracks/{id}` (fetch synthesis progress).

### Frontend
* Audio waveforms preview player on each dialogue line.
* Voice enrollment modal featuring micro-recordings for consent verification statements.

### Backend
* Celery worker integration running under the `realtime_queue`.
* Audio processing pipeline wrapper (FFmpeg volume normalization and noise gate).
* Digital signature integration injecting Meta's **AudioSeal** watermarks.

### AI
* XTTS v2 model pipeline setup within the voice worker engine.
* Audio analysis model checking SNR (Signal-To-Noise Ratio) of enrolled voice prints.

### Testing
* Audio synthesis quality metrics test suite.
* Biometric voice consent validation checks testing.

### Deployment
* Deployment script provisioning GPU-enabled Docker containers.
* Setup of private S3 / MinIO storage buckets for keeping raw voice prints secure.

---

## Phase 4: Storyboarding & Video Diffusion

### Features
* Storyboard prompt generator (auto-drafts prompt details from scene descriptions).
* Visual reference frame styling (enforcing aesthetic consistency across generated clips).
* Video clip synthesis (renders short, silent visual sequences).
* Camera motion customization (configure camera zooms, tilts, pans, and rolls).

### Database
* Schema Creation: `storyboards` and `video_clips` tables.

### API
* **POST** `/api/v1/scenes/{id}/storyboards/generate` (draft prompt cards).
* **POST** `/api/v1/video-assets/generate` (trigger video diffusion render jobs).

### Frontend
* Grid interface for storyboards featuring prompt text fields, seed settings, and regenerate triggers.
* Drag-and-drop reference image uploader for visual guides.
* Sliders UI to configure camera movement directions (X, Y, Z translation, zoom level).

### Backend
* Celery worker task pipeline mapping to `media_queue`.
* Dynamic model weight swapping system (switching between SDXL and Video Diffusion models).

### AI
* Storyboard Agent prompting libraries using Gemini-1.5-pro to output image descriptors.
* Stable Video Diffusion (SVD) and Fal.ai API adapters for clip synthesis.

### Testing
* Verification tests ensuring visual prompt enhancements are successfully generated.
* Parallel task worker tests validating load-shedding and worker queue failovers.

### Deployment
* Kubernetes Horizontal Pod Autoscaler (KEDA) configuration setup tracking Redis queue depth.
* Deployment configuration mapping to spot instance GPU pools.

---

## Phase 5: Timeline Canvas & Enterprise Launch

### Features
* Multi-layer canvas timeline editor (drag-and-drop layers for Video, Dialogues, SFX, and Subtitles).
* Word-level dynamic subtitles burn-in.
* Final movie compilation and export (stitching components into a single file).
* Workspace credit balances tracking (Stripe subscription integration).

### Database
* Schema Creation: `subtitles` table.
* Relational billing ledger indexes and transactional locks.

### API
* **POST** `/api/v1/scenes/{id}/stitch` (compile final video).
* **GET** `/api/v1/ws/projects/{id}` (WebSocket streaming progress statistics).
* **POST** `/api/v1/billing/checkout` (Stripe integration hook).

### Frontend
* Interactive, timeline canvas track (built using Canvas/SVG layers).
* Style customizer for subtitles (font selections, outline stroke, active word color).
* Live compilation progress modal showing real-time rendering statistics.

### Backend
* Celery worker task mapping to `batch_queue`.
* FFmpeg stitcher processing loops (video concat filters, audio delay mixers, subtitle drawer overlays).
* Transactions billing middleware tracking and charging credits dynamically.

### AI
* Whisper alignment worker extracting word timing arrays.
* Subtitle translation agent.

### Testing
* Playwright end-to-end integration tests verifying project upload -> script parsing -> rendering pipeline execution.
* Transaction stress tests validating billing ledger locking configurations.

### Deployment
* Complete Kubernetes Helm charts setup.
* Prometheus metric collectors and Grafana dashboard layout monitoring system health.
