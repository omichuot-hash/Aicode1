-- ============================================================
-- Rollback: 012_translation_segments_cue_id_rollback.sql
-- Description: Remove cue_id constraints and indexes.
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

ALTER TABLE translation_segments
    DROP CONSTRAINT IF EXISTS chk_translation_segments_cue_id_not_zero;

COMMENT ON COLUMN translation_segments.cue_id IS NULL;

DELETE FROM schema_migrations WHERE version = '012';

COMMIT;

DROP INDEX CONCURRENTLY IF EXISTS idx_translation_segments_job_cue;
DROP INDEX CONCURRENTLY IF EXISTS idx_translation_segments_job_status;
