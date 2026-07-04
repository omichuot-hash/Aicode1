# FilmAI Studio: Master Development Roadmap

This document maps the evolution of the FilmAI Studio SaaS platform across five phases, specifying features, data schemas, API routes, and testing parameters for each development cycle.

---

## Phase 1: Core Platform & AI Provider Setup (Sprint 1 - 2)
*Completed & Verified.*
- **System Layout:** Turborepo monorepo workspaces mapping `@filmai/web`, `@filmai/db`, and `@filmai/ui`.
- **AI Provider Center:** Gateway proxy encrypting external developer tokens with AES-256-GCM.
- **Story Studio Ingestion:** Lenient script parser supporting SRT/VTT parsing and fountain file ingestion.
- **Voice Studio Cloning:** Baseline voice presets, biometric phrase verification, and AudioSeal digital watermarks.
- **Billing Ledger:** Async PostgreSQL transactions tracking credit allocation.
- **Admin Console:** Limits override board checking daily VRAM allocation and audit logs.

---

## Phase 2: Timeline Canvas & Subtitle Studio Pro (Sprint 3 - 4)
*Current Focus.*
- **Virtualized Timeline Studio:** Horizontal multitrack viewports built on virtualized elements.
- **Subtitle Studio Pro Core:**
  - *Translation Memory & Glossary:* SQLite/Redis tables cache term translation mappings.
  - *ASS Editor & Karaoke:* Dynamic timing tags rendering synced word highlights on screen.
  - *AI Context Translation:* LLM translation agent feeding on scene setting and character description context.
  - *Collaboration Locks:* Redis locks scoping editing states on single subtitle rows.
- **Diarization Pipeline:** Pyannote audio segmentation and character assignment.

---

## Phase 3: Character & Prompt Studios (Sprint 5)
- **Character Studio Profiles:** Vector-guided speaker profiles, emotional preset states, and biometric license keys.
- **Prompt Studio Engine:** Versioned prompt template YAML directories storing lighting keys, camera transitions, and visual tags.
- **Asset Library:** Multi-tenant media catalog tracking file formats, paths, and metadata.

---

## Phase 4: Image & Video Diffusion Studios (Sprint 4.5 - 6)
- **Image Studio:** Multi-model reference frame rendering engine (SDXL, Midjourney-style APIs) with seed retention and style locking.
- **Video Studio:** Video diffusion module compiling short silent sequences, panning camera controls, and custom motions.
- **Split-and-Stitch Render Engine:** Chunks timelines, renders segments in parallel, and runs a fast FFmpeg concatenator assembly.

---

## Phase 5: Workflow Engine & Plugin Marketplace (Sprint 7 - 8)
- **Workflow Engine:** Graph-based DAG automation runner allowing developers to string tasks together.
- **Plugin Marketplace:** Extension registry allowing third-party gRPC sidecars or TypeScript modules.
- **Enterprise Integrations:** SAML SSO and SCIM directory sync integrations.
