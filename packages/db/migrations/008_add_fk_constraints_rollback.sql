-- ============================================================
-- Rollback: 008_add_fk_constraints_rollback.sql
-- Description: Drop all FK constraints added by migration 008.
-- Safe at any point. DROP CONSTRAINT holds ShareRowExclusiveLock
-- briefly but does not block concurrent reads.
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

ALTER TABLE project_versions           DROP CONSTRAINT IF EXISTS fk_project_versions_project;
ALTER TABLE glossaries                 DROP CONSTRAINT IF EXISTS fk_glossaries_workspace;
ALTER TABLE glossary_entries           DROP CONSTRAINT IF EXISTS fk_glossary_entries_glossary;
ALTER TABLE name_dictionary_entries    DROP CONSTRAINT IF EXISTS fk_name_dict_workspace;
ALTER TABLE translation_memory_entries DROP CONSTRAINT IF EXISTS fk_tm_entries_workspace;
ALTER TABLE translation_jobs           DROP CONSTRAINT IF EXISTS fk_translation_jobs_track;
ALTER TABLE translation_jobs           DROP CONSTRAINT IF EXISTS fk_translation_jobs_provider;
ALTER TABLE translation_segments       DROP CONSTRAINT IF EXISTS fk_translation_segments_job;
ALTER TABLE render_jobs                DROP CONSTRAINT IF EXISTS fk_render_jobs_project;
ALTER TABLE activities                 DROP CONSTRAINT IF EXISTS fk_activities_workspace;
ALTER TABLE activities                 DROP CONSTRAINT IF EXISTS fk_activities_user;
ALTER TABLE notifications              DROP CONSTRAINT IF EXISTS fk_notifications_user;
ALTER TABLE upload_sessions            DROP CONSTRAINT IF EXISTS fk_upload_sessions_workspace;

DELETE FROM schema_migrations WHERE version = '008';

COMMIT;
