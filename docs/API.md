# API Gateway Reference Specification

This document details the REST API endpoints and WebSocket channels exposed by the FilmAI Studio Orchestrator service.

## 1. Gateway Protocol & Routing
* **Base URL:** `http://localhost:8000/api/v1` (local development) or `https://api.filmai.studio/api/v1` (production).
* **Content Type:** `application/json` for requests/responses.
* **Authentication:** HTTP Bearer token authorization header: `Authorization: Bearer <JWT_TOKEN>`.

---

## 2. API Endpoints

### 2.1 Project Management

#### Create Project
* **POST** `/projects`
* **Request:**
  ```json
  {
    "name": "Sci-Fi Space Odyssey",
    "description": "A high-concept short film about a stranded astronaut.",
    "aspect_ratio": "16:9"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "id": "a90b4a47-c0e8-4663-8a39-9ea2b0b1c099",
    "name": "Sci-Fi Space Odyssey",
    "description": "A high-concept short film about a stranded astronaut.",
    "aspect_ratio": "16:9",
    "created_at": "2026-07-04T10:00:00Z"
  }
  ```

#### Get Project Details
* **GET** `/projects/{id}`
* **Response (200 OK):**
  ```json
  {
    "id": "a90b4a47-c0e8-4663-8a39-9ea2b0b1c099",
    "name": "Sci-Fi Space Odyssey",
    "scenes": [
      {
        "id": "f583e74b-e85d-4008-8e6d-965a7df427e1",
        "scene_number": 1,
        "title": "INT. COCKPIT - NIGHT"
      }
    ]
  }
  ```

---

### 2.2 Script & Storyboarding

#### Process Screenplay Text
* **POST** `/projects/{id}/script`
* **Request:**
  ```json
  {
    "raw_text": "INT. COCKPIT - NIGHT\n\nCOMMANDER KEVIN sits in front of flashing monitors. He looks worried."
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "script_id": "c1221b6d-a128-4ce6-90e9-b59a84a6c8e3",
    "scenes_detected": 1,
    "characters_detected": ["COMMANDER KEVIN"]
  }
  ```

#### Generate Storyboard Prompts
* **POST** `/scenes/{scene_id}/storyboards/generate`
* **Response (202 Accepted):**
  ```json
  {
    "job_id": "job_01h874b29ab2f97a8e7e112d",
    "status": "pending",
    "message": "Storyboard rendering job queued."
  }
  ```

---

### 2.3 Audio Synthesis & Subtitles

#### Generate Dialogue Audio
* **POST** `/scenes/{scene_id}/audio/generate`
* **Request:**
  ```json
  {
    "character_id": "d16c023d-b4b1-419b-abfb-9d22032fb912",
    "text": "Control, we have a major pressure warning in block seven."
  }
  ```
* **Response (202 Accepted):**
  ```json
  {
    "audio_track_id": "78eead33-b4cf-4d9f-a2e1-4566c0fba32f",
    "status": "queued"
  }
  ```

#### Generate Subtitle Tracks
* **POST** `/video-assets/{id}/subtitles/generate`
* **Request:**
  ```json
  {
    "language_code": "en-US"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "subtitle_id": "e93ee5c5-cc83-4ee1-b0e2-e1d5334ee0b3",
    "srt_url": "https://storage.filmai.studio/assets/srt/en-US_e93ee5.srt"
  }
  ```

---

### 2.4 Rendering & Timeline Assembly

#### Stitch Scene Components
* **POST** `/scenes/{scene_id}/stitch`
* **Request:**
  ```json
  {
    "audio_layer_ids": ["78eead33-b4cf-4d9f-a2e1-4566c0fba32f"],
    "video_layer_ids": ["3fa85f64-5717-4562-b3fc-2c963f66afa6"],
    "burn_subtitles": true
  }
  ```
* **Response (202 Accepted):**
  ```json
  {
    "render_job_id": "job_99a8731d1029c7811aa2",
    "status": "processing"
  }
  ```

---

## 3. WebSockets Server Integration
Clients connect to track real-time generation and stitching progress.
* **WebSocket Endpoint:** `ws://localhost:8000/api/v1/ws/projects/{project_id}`

### 3.1 Server Outbound Message Schema
```json
{
  "event": "render_progress",
  "data": {
    "job_id": "job_99a8731d1029c7811aa2",
    "percent_completed": 45,
    "current_stage": "Stitching audio tracks onto video frame",
    "error": null
  }
}
```

---

## 4. Error Code Catalog
API responses containing validation errors or server failures adhere to this shape:

```json
{
  "error_code": "RESOURCE_NOT_FOUND",
  "message": "The project with id a90b4a47-c0e8-4663-8a39-9ea2b0b1c099 does not exist.",
  "details": null
}
```

Common Error Codes:
* `UNAUTHORIZED`: Invalid or expired JWT token.
* `INSUFFICIENT_CREDITS`: Workspace has run out of provider generation tokens.
* `INFERENCE_FAILED`: Underlaying model service threw an unhandled error.
* `LOCK_CONFLICT`: Scene is locked by another active editor session.
