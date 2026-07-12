# Platform Engineering Roadmap — Sprints 10 to 12

This document details the upcoming engineering milestones to transition FilmAI Studio into a robust, high-performance, and secure enterprise-grade platform.

```mermaid
gantt
    title FilmAI Studio Enterprise Transition
    dateFormat  YYYY-MM-DD
    section Sprint 10: Security & Persistence
    Persist mock routes            :active, 2026-07-12, 5d
    Integrate KMS vault            :active, 2026-07-15, 4d
    Playwright E2E Setup           :active, 2026-07-16, 5d
    section Sprint 11: Global Search & Storage
    Develop Global Search API      :2026-07-20, 5d
    Storage Manager UI             :2026-07-22, 6d
    MinIO/R2 Storage Adapter       :2026-07-25, 4d
    section Sprint 12: Telemetry & UX Polish
    Redis SSE Notification Center  :2026-07-28, 6d
    Activity Progress overlays     :2026-07-31, 5d
    Command Palette & Shortcuts    :2026-08-02, 4d
```

---

## 🛠️ Sprint 10: Security Hardening & Persistence
**Focus**: Move from mock memory layouts to fully secure, database-backed infrastructure.

1. **Database Persistence & SQL Migrations (Priority: High)**:
   - **SQL Migrations to Write**:
     - `005_project_version.sql`: Sets up version tracking for workspace items.
     - `006_render_queue.sql`: Handles video rendering job state queues.
     - `007_storage.sql`: Defines virtual storage bucket and directory structures.
   - **Missing Tables**: `ProjectVersion`, `Activity`, `Notification`, `UploadSession`, `TranslationJob`, `RenderJob`, `Worker`, `AuditLog`.
   - **Refactor Core Services**: Connect volatile `security.py`, `analytics.py`, and `cloud_infra.py` endpoints to these tables instead of in-memory stores.
2. **Biometric Audit Trails**:
   - Implement database logging for character voice clone verification signatures.
3. **E2E Playwright Automation**:
   - Write E2E test cases validating authentication, workspace creation, and project configuration changes under Bun.

---

## 📂 Sprint 11: Global Search & Storage Engine
**Focus**: Add cross-workspace lookup and a complete asset manager.

1. **Global Search Engine (Priority: High | Estimate: 6h)**:
   - **Frontend Module**: `apps/web/src/app/search`
   - **Components**: `SearchPage`, `SearchDialog`, `SearchBar`, `RecentSearch`, `SavedSearch`, `SearchHistory`
   - **APIs**:
     - `GET /search` (Execute search query)
     - `POST /search/history` (Save search query to history)
     - `DELETE /search/history` (Clear search query from history)
   - **Database Tables**:
     - `SearchHistory` (Tracks recent queries per user)
     - `SavedSearch` (Saves custom filters and keywords)
     - `SearchIndex` (Optimized index structures for triggers)
   - **Logic**: Support debouncing, keyword highlighting, pagination, filtering, and sorting of results (Projects, Subtitles, Videos, Images, Audio, Voices, Translation Memory, Prompts, Users, Logs, API Keys, Workspaces).
2. **Storage Manager (Priority: High | Estimate: 2 Sprints | Spans Sprint 11 & 12)**:
   - **Frontend Components**: `Storage Dashboard`, `Folder Tree`, `Preview`, `Grid`, `List`, `Upload Queue`, `Recycle Bin`, `Cloud Status`
   - **Backend Services**: `StorageService`, `StorageController`, `Chunk Upload`, `Multipart Upload`
   - **Database Tables**:
     - `StorageFile` (File metadata and URLs)
     - `StorageFolder` (Nested virtual directories hierarchy)
     - `StorageVersion` (Tracks revision history for file overrides)
     - `StorageShare` (Manages public/workspace share links)
     - `StoragePermission` (Granular RBAC sharing overrides)
   - **API Endpoints**:
     - `POST /upload` (Executes chunked and multipart files ingestion)
     - `GET /storage` (Fetches directories and asset list)
     - `DELETE /storage` (Enqueues soft deletes or empties Recycle Bin)
     - `PATCH /rename` (Modifies virtual filenames/directories)
3. **API Performance Optimization (Priority: High | Estimate: 2h)**:
   - **Target API**: `/api/projects` (Retrieves user workspaces projects list).
   - **Performance Goal**: Reduce latency from 320ms to 80ms.
   - **Implementation**: Integrate Redis Caching layer. Set a Time-to-Live (TTL) of 5 minutes. Implement automated invalidation hooks executing whenever a project is created, updated, or deleted.

---

## 📡 Sprint 12: Notification Telemetry & UX Polish
**Focus**: Improve real-time UI/UX state updates and accessibility features.

1. **Redis-SSE Notification Center & Missing APIs (Priority: High)**:
   - **APIs to Implement**:
     - `GET /search` (Global text search)
     - `POST /render` (Trigger video rendering)
     - `GET /queue` (Get rendering/worker queue status)
     - `GET /analytics` (Get project and workspace usage reports)
     - `GET /logs` (Fetch audit and system logs)
     - `POST /translation/retry` (Retry failed translations)
     - `PATCH /subtitle` (Modify subtitle timestamps)
     - `DELETE /asset` (Delete asset from storage)
   - Connect Celery task updates to Server-Sent Events (SSE) to broadcast progress directly to the Next.js client.
2. **Dashboard UI Polish & Components**:
   - **UI Deliverables**: `Skeleton` loaders, `Error Boundary` pages, `Infinite Scroll` for grids, `Virtual Table` for large datasets, `Command Palette` (CMD+K), `Keyboard Shortcut` system, and `Resizable Sidebar` handles.
   - Add standard ARIA labels, semantic landmark selectors, and keyboard shortcut focus guides.
