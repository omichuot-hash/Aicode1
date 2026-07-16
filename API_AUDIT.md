# API Audit & Specification: FilmAI Studio Enterprise

This document logs the audit and unified route mapping for the FilmAI Studio Enterprise backend API, covering all routers declared in [main.py](file:///c:/Ai%20studio/services/orchestrator/main.py) under the `/api/v1` prefix.

---

## 1. Unified Response Envelope

All API endpoints follow a standardized, predictable JSON envelope structure to ensure frontend type safety and unified error parsing:

```json
{
  "success": true,
  "data": {},
  "message": "Operation completed successfully.",
  "error": null,
  "meta": {
    "timestamp": "2026-07-13T09:00:00Z"
  }
}
```

If an error is thrown, the format shifts to:

```json
{
  "success": false,
  "data": null,
  "message": "Error description message.",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [
      {
        "field": "username",
        "issue": "Field is required."
      }
    ]
  },
  "meta": {}
}
```

---

## 2. API Endpoint Directory

The following routes have been registered and audited:

### 2.1 Authentication & Workspace (`/api/v1/auth`, `/api/v1/projects`)
* **POST `/auth/register`**: Registers a new user. Initializes a default workspace and feeds initial credits balance.
* **POST `/auth/login`**: Authenticates user credentials. Returns JWT access token and refresh token.
* **POST `/auth/logout`**: Revokes client token sessions.
* **GET `/projects`**: Lists all projects under the active `workspace_id`.
* **POST `/projects`**: Creates a new project workspace.

### 2.2 Dashboard Statistics (`/api/v1/dashboard/summary`)
* **GET `/dashboard/summary?workspace_id={id}`**: Returns live database-backed metrics for the active workspace:
  * `total_projects`: Database count of projects.
  * `total_files`: Database count of nodes matching `type == 'file'`.
  * `active_jobs_count`: Count of running/pending/queued translation jobs.
  * `completed_jobs_count`: Count of completed translation jobs.
  * `failed_jobs_count`: Count of failed translation jobs.
  * `storage_used_bytes`: Current allocation queried from the `WorkspaceQuota` schema.
  * `credits`: Current active balance.

### 2.3 Subtitle Studio & Translation (`/api/v1/subtitles`, `/api/v1/translation-jobs`)
* **POST `/subtitles/upload`**: Validates headers and parses uploaded SRT/VTT file streams.
* **GET `/subtitles/{track_id}/cues`**: Fetches parsed time cues array with translation fields.
* **PATCH `/subtitles/{track_id}/cues/{cue_id}`**: Saves manual cue translation and text updates.
* **POST `/translation-jobs` & `/translation/jobs`**: Decora-mapped dual routes to queue a new AI-driven translation batch job.
* **GET `/translation-jobs/{job_id}` & `/translation/jobs/{job_id}`**: Retrieves progress logs, status, and ETA stats.

### 2.4 Prompt Library & Glossaries (`/api/v1/prompt-templates`, `/api/v1/glossaries`)
* **GET `/prompt-templates`**: Fetches style profile templates (historical, cultivation, donghua).
* **POST `/glossaries`**: Registers workspace-specific term glossary sheets.

### 2.5 Voice & Script Studio (`/api/v1/voice`, `/api/v1/scripts`, `/api/v1/characters`)
* **GET `/voice/presets`**: Returns lists of loaded speaker profiles (gender, accent, language).
* **POST `/voice/generate`**: Enqueues text-to-speech audio rendering.
* **GET `/scripts`**: Screenplay Fountain editor content draft manager.
* **GET `/characters`**: Project character catalogs and presets management.

---

## 3. Auditing & Safety Checklist

* **Authentication Guard**: Verified that JWT verification checks protect all `/api/v1/*` routes (excluding login/register).
* **Workspace Boundary Control**: Endpoint queries strictly check workspace parameters against user memberships in the `workspace_members` table to prevent cross-tenant data leaks.
* **API Route Mapping Safety**: All endpoints use parameter binding to prevent database query injection vulnerabilities.
