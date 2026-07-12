# Product TODO List — Production Verification & Redesign

This document outlines the urgent tasks and backlog items needed to convert FilmAI Studio from a prototype/mock-oriented environment into a production-grade, secure Enterprise SaaS platform.

## 🔴 Critical Priority (Must Implement in Sprint 10)
- [ ] **Convert In-Memory Routers to Database Storage**: Connect `security.py`, `analytics.py`, `cloud_infra.py`, `marketplace.py`, and `telemetry` to Postgres/SQLite. Remove mock variables (`roles`, `active_sessions`, `vault_secrets`).
- [ ] **Database Schema Migrations**: Generate migration scripts `005_project_version.sql`, `006_render_queue.sql`, and `007_storage.sql`. Implement tables: `ProjectVersion`, `Activity`, `Notification`, `UploadSession`, `TranslationJob`, `RenderJob`, `Worker`, and `AuditLog`.
- [ ] **Implement Encrypted Secret Vault**: Replace cleartext vault simulation in `security.py` with an actual KMS integration (HashiCorp Vault or AWS KMS).
- [ ] **Establish E2E Integration Test Suite**: Write Playwright test configurations under `apps/web/tests/` to validate auth flow, outline syncing, and rendering queue states automatically.
- [ ] **Secure File Upload Sanitization**: Implement MIME-type check, magic-byte inspection, and size restrictions in `UploadService` to prevent arbitrary file upload vulnerabilities.
- [ ] **Refactor Dashboard God Component (Critical | Est: 4h)**: Deconstruct `apps/web/app/dashboard/page.tsx` (2700 lines) into `DashboardHeader`, `DashboardSidebar`, `DashboardContent`, `DashboardCard`, `DashboardStatistics`, `DashboardNotification`, and `DashboardQueue` components.

## 🟡 High Priority (Sprint 11)
- [ ] **Global Search Module (High Priority | Est: 6h)**: Implement `apps/web/src/app/search` including `SearchPage`, `SearchDialog`, `SearchBar`, `RecentSearch`, `SavedSearch`, and `SearchHistory`. Expose `GET /search`, `POST /search/history`, and `DELETE /search/history` API endpoints. Define `SearchHistory`, `SavedSearch`, and `SearchIndex` database tables.
- [ ] **Drizzle/SQLAlchemy Schema Synchronization Check**: Audit and index missing foreign key fields in Drizzle's `schema.ts` and SQLAlchemy's `models.py`.
- [ ] **Redis Caching for /api/projects (Est: 2h)**: Cache projects list with a 5-minute TTL to reduce retrieval latency from 320ms to 80ms. Configure automatic cache invalidation on any project update.
- [ ] **Interactive Waveform Editor**: Integrate Wavesurfer.js inside `SubtitleTimeline.tsx` to visualize audio files alongside timed cue cards.

## 🟢 Medium Priority (Sprint 12)
- [ ] **Storage Manager & Upload Queue (Priority: High | Est: 2 Sprints)**: Implement `Storage Dashboard`, `Folder Tree`, `Preview`, `Grid`, `List`, `Upload Queue`, `Recycle Bin`, and `Cloud Status`. Build backend `StorageService`/`StorageController` with chunked/multipart uploads. Define `StorageFile`, `StorageFolder`, `StorageVersion`, `StorageShare`, and `StoragePermission` tables. Expose `POST /upload`, `GET /storage`, `DELETE /storage`, and `PATCH /rename` APIs.
- [ ] **Missing API Infrastructure (Sprint 12 | High Priority)**: Implement endpoints `GET /search`, `POST /render`, `GET /queue`, `GET /analytics`, `GET /logs`, `POST /translation/retry`, `PATCH /subtitle`, and `DELETE /asset`.
- [ ] **Dashboard UI Components (Sprint 12 | High Priority)**: Build dashboard skeleton screens, error boundaries, infinite scrolling wrappers, virtual tables for lists, CMD+K command palette, keyboard shortcut hooks, and a resizable sidebar panel.
- [ ] **Rate Limiting & IP Throttling**: Add slowapi/limiter middleware to critical backend endpoints (`/auth/login`, `/ai-providers/call`).

## 🔵 Low Priority (Backlog)
- [ ] **Translation Cost Estimate UI**: Show estimated token count and cost usage before triggering Translation API jobs.
- [ ] **Keyboard Shortcuts Overlay**: Design a settings panel explaining hotkeys for timeline edits (Shift timeline, split, merge, undo/redo).
