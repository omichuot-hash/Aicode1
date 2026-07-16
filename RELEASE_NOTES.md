# Release Notes: FilmAI Studio Enterprise v1.0.1

We are pleased to announce the release of **FilmAI Studio Enterprise v1.0.1**, which introduces critical stability fixes, workspace configurations sync, and production hardening improvements.

---

## 1. Summary of Changes

### 1.1 Backend Stability Hardening
* **Traversals Traps Correction**: Resolved an `AttributeError` in background translation workers when attempting to resolve project scopes from `VideoClip.project`. The worker now safely traverses through `VideoClip.scene.project`.
* **API Route Decoupling**: Mapped routes in [translation_jobs.py](file:///c:/Ai%20studio/services/orchestrator/routes/translation_jobs.py) to support both `/translation-jobs` and `/translation/jobs` endpoint styles, satisfying frontend clients and QA integration tests simultaneously.
* **Credentials Integration**: Upgraded the translation orchestrator gateway to fetch, decrypt, and apply client-specific keys registered in the `ai_providers` database table, replacing static sandbox mocks.

### 1.2 Frontend & UI Polish
* **Next.js Root Error Boundary**: Created [error.tsx](file:///c:/Ai%20studio/apps/web/src/app/error.tsx) to capture runtime layout rendering errors gracefully within a premium glassmorphic diagnostics panel.
* **Live Dashboard Statistics**: Connected active dashboards to count actual files, projects, active queue processes, and storage limits from the local database.

---

## 2. Operational Guidelines

* **Database Migrations**: Pre-run migration scripts are already fully synchronized in `packages/db/migrations`. SQLite schema tables initialize automatically on service start.
* **Seeded Accounts**:
  * **Email**: `admin@filmai.local`
  * **Password**: `Password123!`
