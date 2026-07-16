# Frontend-Backend Integration Map: FilmAI Studio Enterprise

This document details the interface connection structures between the Next.js frontend pages and FastAPI backend routers.

---

## 1. Unified API Client

The frontend interacts with backend APIs using a pre-configured Axios instance in [api-client.ts](file:///c:/Ai%20studio/apps/web/src/app/utils/api-client.ts). It enforces:
* **Base URL Integration**: Routes query `http://127.0.0.1:8000/api/v1` in local environments.
* **Authentication Interceptors**: Automatically appends the Bearer JWT token from browser local storage to all request headers:
  ```typescript
  config.headers.Authorization = `Bearer ${token}`;
  ```
* **Unified Error Mapping**: Intercepts HTTP 401 response statuses to automatically trigger session clear operations and redirect browsers to `/login`.

---

## 2. Component and API Mapping Table

| Frontend Component | UI File Path | API Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **`LoginForm`** | [LoginForm.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/LoginForm.tsx) | `POST /auth/login` | Passes email and password payloads, saving returned JWT tokens. |
| **`SubtitleStudio`** | [SubtitleTranslationStudio.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTranslationStudio.tsx) | `GET /subtitles/{id}/cues` | Ingests parsedTimed cue card lists, updating manual segment changes via `PATCH`. |
| **`TranslationQueue`** | [TranslationQueue.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/TranslationQueue.tsx) | `GET /translation-jobs` | Polls progress and status updates for active background processes. |
| **`UploadCenter`** | [UploadCenter.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/UploadCenter.tsx) | `POST /subtitles/upload` | Handles file upload validation and parsers ingestion. |
| **`ExportCenter`** | [ExportCenter.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/ExportCenter.tsx) | `POST /subtitles/{id}/export` | Packages timed subtitle cue data back into SRT, VTT, or ASS files. |
| **`Dashboard`** | [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) | `GET /dashboard/summary` | Queries real-time asset sizes, active jobs, and credit balances. |

---

## 3. Real-Time State Synchronization

* **Queue Polling Engine**: The `TranslationQueue.tsx` component implements a robust polling hook that updates the UI state every 3,000ms until a job changes state to `completed` or `failed`.
* **Cues Render Sync**: Upon queue completion, the queue modal triggers a callback to re-fetch cues from `/subtitles/{track_id}/cues`. This refreshes the React state variables directly, updating the Timed Cards on the screen immediately.
* **Authentication Route Guards**: The root component wraps its rendering tree inside the `AuthProvider` wrapper, checking token validity before rendering dashboard layouts. Unauthenticated access redirect processes are handled on the client side.
