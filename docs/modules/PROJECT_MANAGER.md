# Module Specification: Project Manager (PROJECT_MANAGER)

## 1. Purpose
Handles project metadata configurations, collaborator sharing controls, canvas settings, and final output exports.

## 2. Features
* Project customization configs (aspect ratios: 16:9, 9:16, 1:1, framerate, video standards).
* Collaborator invites mapping team permissions (read, write, admin).
* Project archive, export and restore workflows.
* Consolidated exports panel containing histories of completed video links.

## 3. User Flow
1. User enters the Project Manager via project settings sidebars.
2. User modifies canvas presets (e.g. shifts format to vertical 9:16).
3. User adds collaborators by entering email tags and assigning role levels.
4. User clicks "Export Project" and selects quality codecs (H.264/H.265).

## 4. UI Components
* **Configuration Form:** Select inputs for aspect ratio, frame rate, and target output codecs.
* **Collaborators Manager Panel:** Lists active team members with dropdown selector overrides.
* **Export Timeline:** Gallery showing compiled MP4 video links with size metrics and download triggers.

## 5. Database Tables
* `projects`: Customizes target layout sizes, tags, and settings.
* `workspace_members`: Validates user invitation permissions.
* `video_assets`: Lists files eligible for inclusion in final exports.

## 6. API Endpoints
* **PUT** `/projects/{id}/settings` (update resolutions and framerate presets).
* **POST** `/projects/{id}/share` (add collaborators).
* **POST** `/projects/{id}/export` (trigger compile orchestration).

## 7. AI Workflow
* **Project Summarizer:** Auto-generates summary summaries and cinematic tag logs based on parsed script structures and storyboards.

## 8. Background Jobs
* **Workspace Packer:** Workers bundle and zip raw audio, video, and screenplay assets for users downloading a complete project backup.
* **Export Pruner:** Weekly task deleting legacy export files older than 30 days to free up S3 storage space.

## 9. Future Scalability
* Distributed database partitioning mapping projects by regional location tags to reduce database request latency.
