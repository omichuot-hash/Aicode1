# Engineering Plan: Sprint 7 - Storyboard Studio & Image Generation

This engineering plan details the goals, file changes, and implementation checklist for Sprint 7.

---

## 1. Goals
- **API Proxy Integrations:** Securely route prompt requests to Fal.ai / SDXL APIs using active AI Provider credentials.
- **Storyboard Grid Explorer:** Add a dashboard tab inside the client showing generated scenes storyboard panels.
- **Style Continuity Locker:** Enforce consistent visual outcomes by locking prompt seeds.

---

## 2. Technical Architecture

```
[UI Ingestion Form] ──> [POST /projects/{id}/storyboard] ──> [Fal.ai / SDXL API]
                                                                  │
                                                                  ▼
[Asset Explorer Grid] <── [GET /projects/{id}/storyboard] <── [media_assets Table]
```

---

## 3. Estimated Files Affected

### Database Layer
- [MODIFY] [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) – Append generation seeds parameters to `media_assets`.
- [MODIFY] [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py) – Synchronize SQLAlchemy columns.

### Backend Routing Layer
- [NEW] [storyboard.py](file:///c:/Ai%20studio/services/orchestrator/routes/storyboard.py) – API routing endpoint handling diffusion proxy requests.
- [NEW] [test_storyboard.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_storyboard.py) – Integration testing diffusion mock adapters.

### Frontend Presentation Layer
- [NEW] [StoryboardPanel.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/StoryboardPanel.tsx) – Grid console display for visual preview thumbnails.
- [MODIFY] [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) – Wire triggers and buttons.

---

## 4. API Design

### 4.1 Trigger Storyboard Image Generation
- **Route:** `POST /api/v1/projects/{id}/storyboard/generate`
- **Request Body:**
```json
{
  "prompt": "Cinematic shot of a spacesuit helmet reflecting starry galaxies, dark cyberpunk mood.",
  "negative_prompt": "blurry, low quality, cartoon",
  "seed": 10221994,
  "aspect_ratio": "16:9"
}
```
- **Response JSON:**
```json
{
  "asset_id": "asset_uuid",
  "file_url": "https://storage.googleapis.com/filmai-assets/storyboard_01.jpg",
  "status": "completed",
  "seed": 10221994
}
```

---

## 5. Implementation Checklist

### Phase 7.1: Image Diffusion Proxies (Backend)
- [ ] Implement Fal.ai client handler utilizing dynamic API keys from workspace configs.
- [ ] Add `POST /projects/{id}/storyboard/generate` endpoint.
- [ ] Write pytest suites in `test_storyboard.py` testing proxy rate limiting and key failure mitigations.

### Phase 7.2: Storyboard Grid Panels (Frontend UI)
- [ ] Build `StoryboardPanel.tsx` grid viewing cards.
- [ ] Implement "Lock Seed" buttons inside cards saving values for future generations.
- [ ] Verify type safety checks and Next.js production builds.
