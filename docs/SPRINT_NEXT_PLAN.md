# Engineering Plan: Sprint 6 - Multitrack Sequencer & Asset Library

This document outlines the implementation plan for Sprint 6, focusing on expanding the virtualized Canvas timeline into a multitrack sequencer and building the asset catalog database library.

---

## 1. Goals
- **Multitrack Sequencer:** Expand the single-track HTML5 Canvas timeline into a multitrack sequencer displaying Video Shot Blocks, Voice/Dialog audio tracks, and Subtitle cues chronologically.
- **Asset Library:** Design and expose a multi-tenant media asset library tracking file format types, S3 path URLs, durations, and project filters.

---

## 2. Scope & Boundaries
- Limit multitrack timeline tracking to three primary track lanes: Video Shots, Dialogue Audio, and Subtitles.
- Secure MinIO/S3 references with tenant tags, checking workspace project boundaries.

---

## 3. Estimated Files Affected

### Database Layer
- [MODIFY] [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) – Declare `media_assets` table schemas (uuid, project_id, filename, file_url, file_type, duration_seconds).
- [MODIFY] [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py) – Sync SQL Alchemy `MediaAsset` model definitions.

### Backend Routing Layer
- [MODIFY] [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py) – Define `AssetUploadResponse`, `AssetQueryResponse` validation structures.
- [MODIFY] [projects.py](file:///c:/Ai%20studio/services/orchestrator/routes/projects.py) – Expose routes:
  - `POST /api/v1/projects/{id}/assets` (register uploaded files).
  - `GET /api/v1/projects/{id}/assets` (query files filtered by asset type).
- [NEW] [test_assets.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_assets.py) – Pytest integration tests validating workspace tenant filters.

### Frontend Presentation Layer
- [MODIFY] [SubtitleTimeline.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTimeline.tsx) – Re-engineer the virtualized `<canvas>` drawing logic to render three horizontal track channels (Video, Audio, Subtitle) at 60fps.
- [NEW] [AssetSidebar.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/AssetSidebar.tsx) – Visual sidebar console listing project media cards (drag items to sequencers).
- [MODIFY] [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) – Import sidebar panel and connect drag events.

---

## 4. Specific System Changes

### 4.1 Database Changes
```sql
CREATE TABLE media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    file_url VARCHAR(1024) NOT NULL,
    file_type VARCHAR(50) NOT NULL, -- 'video' | 'audio' | 'image'
    filename VARCHAR(255) NOT NULL,
    duration_seconds FLOAT NOT NULL DEFAULT 0.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 4.2 API Changes
- **`POST /api/v1/projects/{id}/assets`**
  - **Body:** `{ "file_url": string, "file_type": string, "filename": string, "duration_seconds": float }`
  - **Returns:** `201 Created` with the registered asset database object.
- **`GET /api/v1/projects/{id}/assets?file_type=audio`**
  - **Returns:** List of media assets under the selected project.

### 4.3 UI Changes
- The canvas height increases from `60px` to `120px` to allow three track channels:
  - Track 0 (top): Subtitles (yellow block overlays).
  - Track 1 (mid): Video Shots (blue block frames).
  - Track 2 (bottom): Dialogue Audio (green track waveforms).
- Drag gestures compute vertical offset intersections to identify which track block is currently being grabbed.

---

## 5. Verification & Testing Requirements
- Pytest cases verifying database asset registration endpoints and workspace boundary validations.
- `npx tsc --noEmit` and `npm run build` compilation checks.

---

## 6. Implementation Sequence & Order
1. **DB Schemas:** Add `media_assets` schema to SQL/SQLAlchemy tables.
2. **REST Routes:** Implement backend upload metadata registry endpoints.
3. **Pytest validation:** Write and execute unit tests checking workspace checks.
4. **Canvas multitrack:** Modify `<canvas>` layout renderer to handle multiple horizontal lane channels.
5. **Assets list panels:** Develop React sidebar lists.
6. **Dashboard integration:** Wire components inside `page.tsx` and run Next.js compilation.
