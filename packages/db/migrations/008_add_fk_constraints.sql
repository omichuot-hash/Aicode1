-- ============================================================
-- Migration: 008_add_fk_constraints.sql
-- Description: Retrofit missing FOREIGN KEY constraints on
--              tables created by migrations 005, 006, and 007.
--              Uses NOT VALID + VALIDATE pattern to minimize
--              table locking on existing row sets.
-- Depends on: 000_backfill_migration_history.sql (existing DBs)
--             OR 007_storage.sql (fresh DBs)
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
--
-- EXECUTION GUIDE:
--   Phase 1 (BEGIN/COMMIT below): adds constraints as NOT VALID.
--   Lock held: ShareRowExclusiveLock, milliseconds per statement.
--   Zero downtime.
--
--   Phase 2 (VALIDATE statements below): validates existing rows.
--   Lock held: ShareUpdateExclusiveLock — reads/writes unaffected.
--   Duration: proportional to existing row count (1M rows ≈ 5 min).
--
-- PRE-FLIGHT: Run these queries first; all must return 0 rows:
--   SELECT id FROM project_versions WHERE project_id NOT IN (SELECT id FROM projects);
--   SELECT id FROM glossaries WHERE workspace_id NOT IN (SELECT id FROM workspaces);
--   SELECT id FROM glossary_entries WHERE glossary_id NOT IN (SELECT id FROM glossaries);
--   SELECT id FROM name_dictionary_entries WHERE workspace_id NOT IN (SELECT id FROM workspaces);
--   SELECT id FROM translation_memory_entries WHERE workspace_id NOT IN (SELECT id FROM workspaces);
--   SELECT id FROM translation_jobs WHERE track_id NOT IN (SELECT id FROM subtitles);
--   SELECT id FROM translation_segments WHERE job_id NOT IN (SELECT id FROM translation_jobs);
--   SELECT id FROM render_jobs WHERE project_id NOT IN (SELECT id FROM projects);
--   SELECT id FROM activities WHERE workspace_id NOT IN (SELECT id FROM workspaces);
--   SELECT id FROM upload_sessions WHERE workspace_id NOT IN (SELECT id FROM workspaces);
-- ============================================================

-- ── Phase 1: Add constraints (NOT VALID — no row scan) ────────

BEGIN;

-- 005: project_versions
ALTER TABLE project_versions
    ADD CONSTRAINT fk_project_versions_project
    FOREIGN KEY (project_id)
    REFERENCES projects(id)
    ON DELETE CASCADE
    NOT VALID;

-- 005: glossaries
ALTER TABLE glossaries
    ADD CONSTRAINT fk_glossaries_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE
    NOT VALID;

-- 005: glossary_entries
ALTER TABLE glossary_entries
    ADD CONSTRAINT fk_glossary_entries_glossary
    FOREIGN KEY (glossary_id)
    REFERENCES glossaries(id)
    ON DELETE CASCADE
    NOT VALID;

-- 005: name_dictionary_entries
ALTER TABLE name_dictionary_entries
    ADD CONSTRAINT fk_name_dict_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE
    NOT VALID;

-- 005: translation_memory_entries
ALTER TABLE translation_memory_entries
    ADD CONSTRAINT fk_tm_entries_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE
    NOT VALID;

-- 006: translation_jobs → subtitles (track_id)
ALTER TABLE translation_jobs
    ADD CONSTRAINT fk_translation_jobs_track
    FOREIGN KEY (track_id)
    REFERENCES subtitles(id)
    ON DELETE CASCADE
    NOT VALID;

-- 006: translation_jobs → translation_providers (provider_id, nullable)
ALTER TABLE translation_jobs
    ADD CONSTRAINT fk_translation_jobs_provider
    FOREIGN KEY (provider_id)
    REFERENCES translation_providers(id)
    ON DELETE SET NULL
    NOT VALID;

-- 006: translation_segments → translation_jobs
ALTER TABLE translation_segments
    ADD CONSTRAINT fk_translation_segments_job
    FOREIGN KEY (job_id)
    REFERENCES translation_jobs(id)
    ON DELETE CASCADE
    NOT VALID;

-- 006: render_jobs → projects
ALTER TABLE render_jobs
    ADD CONSTRAINT fk_render_jobs_project
    FOREIGN KEY (project_id)
    REFERENCES projects(id)
    ON DELETE CASCADE
    NOT VALID;

-- 006: activities → workspaces
ALTER TABLE activities
    ADD CONSTRAINT fk_activities_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE
    NOT VALID;

-- 006: activities → users (nullable — SET NULL preserves activity log on user delete)
ALTER TABLE activities
    ADD CONSTRAINT fk_activities_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL
    NOT VALID;

-- 006: notifications → users
ALTER TABLE notifications
    ADD CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE CASCADE
    NOT VALID;

-- 007: upload_sessions → workspaces
ALTER TABLE upload_sessions
    ADD CONSTRAINT fk_upload_sessions_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE CASCADE
    NOT VALID;

INSERT INTO schema_migrations (version, description)
VALUES ('008', 'Retrofit FK constraints on migration 005/006/007 tables (NOT VALID)')
ON CONFLICT (version) DO NOTHING;

COMMIT;


-- ── Phase 2: Validate existing rows (run OUTSIDE transaction) ─
-- Each VALIDATE acquires ShareUpdateExclusiveLock (non-blocking).
-- Safe to run during business hours. Interruptible and re-runnable.

ALTER TABLE project_versions           VALIDATE CONSTRAINT fk_project_versions_project;
ALTER TABLE glossaries                 VALIDATE CONSTRAINT fk_glossaries_workspace;
ALTER TABLE glossary_entries           VALIDATE CONSTRAINT fk_glossary_entries_glossary;
ALTER TABLE name_dictionary_entries    VALIDATE CONSTRAINT fk_name_dict_workspace;
ALTER TABLE translation_memory_entries VALIDATE CONSTRAINT fk_tm_entries_workspace;
ALTER TABLE translation_jobs           VALIDATE CONSTRAINT fk_translation_jobs_track;
ALTER TABLE translation_jobs           VALIDATE CONSTRAINT fk_translation_jobs_provider;
ALTER TABLE translation_segments       VALIDATE CONSTRAINT fk_translation_segments_job;
ALTER TABLE render_jobs                VALIDATE CONSTRAINT fk_render_jobs_project;
ALTER TABLE activities                 VALIDATE CONSTRAINT fk_activities_workspace;
ALTER TABLE activities                 VALIDATE CONSTRAINT fk_activities_user;
ALTER TABLE notifications              VALIDATE CONSTRAINT fk_notifications_user;
ALTER TABLE upload_sessions            VALIDATE CONSTRAINT fk_upload_sessions_workspace;

-- Update migration record to mark validation complete
UPDATE schema_migrations
SET description = 'FK constraints on migration 005/006/007 tables (validated)'
WHERE version = '008';
