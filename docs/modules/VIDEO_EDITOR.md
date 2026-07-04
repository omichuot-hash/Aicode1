# Module Specification: Studio Video Editor (VIDEO_EDITOR)

## 1. Purpose
Provides the web-based canvas timeline editing suite, coordinating multi-track visuals, audio sequences, and subtitle layers.

## 2. Features
* Multi-track visual timeline (supporting separate video, dialogue, sound effects, and music layers).
* Clip editor controls (split, trim, snap-to-grid, move).
* Canvas viewport (HTML5 player rendering low-resolution previews).
* Real-time sync playhead displaying project runtime.
* Keyboard shortcuts (trimming shortcuts: `Space` for play, `S` for split).

## 3. User Flow
1. User enters the editor workspace for an active project.
2. User drags video clips and voiceover tracks from the asset library onto the timeline grid.
3. User splits a clip, adjusts its end parameters, and inserts transitions.
4. User plays the timeline sequence, viewing the dynamic low-resolution preview player.
5. User clicks "Render Final Movie" to trigger the backend composition engine.

## 4. UI Components
* **Asset Library:** Sidebar panel listing generated and uploaded files.
* **Canvas Player:** Center video viewport showing timing overlays and safe zone markings.
* **Timeline Track Editor:** Horizontal canvas panel with tracks, sliders, playheads, and zoom buttons.

## 5. Database Tables
* `projects`: Maps project-level canvas settings.
* `scenes`: Stores scene sequences.
* `timeline_tracks`: Coordinates timelines, clips, offsets, and properties.

## 6. API Endpoints
* **GET** `/api/v1/projects/{id}/timeline` (retrieves project timeline layers configuration).
* **PUT** `/api/v1/projects/{id}/timeline` (saves timeline configuration).
* **POST** `/api/v1/projects/{id}/timeline/lock` (requests project-level workspace locks).

## 7. AI Workflow
* **Director Cut Agent:** Analyzes dialogue timing metrics and suggests automated video transitions to optimize pacing.

## 8. Background Jobs
* **Proxy Generator Task:** Processes full-resolution S3 assets into low-resolution proxy versions to speed up client-side timeline loading.

## 9. Future Scalability
* Figma-style collaborative editing where changes to the timeline layout are broadcast to online editors.
