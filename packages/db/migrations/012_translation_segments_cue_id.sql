-- ============================================================
-- Migration: 012_translation_segments_cue_id.sql
-- Description: Clarify and constrain translation_segments.cue_id.
--
-- cue_id is an application-generated UUID that identifies a
-- specific parsed cue entry within the parent subtitle track's
-- timestamps_json JSONB array. It is NOT a database row ID and
-- cannot have a database FOREIGN KEY constraint.
--
-- This migration:
--   1. Documents the column via COMMENT
--   2. Guards against zero-UUID placeholder values (CHECK)
--   3. Adds a composite index for efficient job-scoped cue lookups
--
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
--
-- PRE-FLIGHT: Run first; must return 0 rows:
--   SELECT id FROM translation_segments
--   WHERE cue_id = '00000000-0000-0000-0000-000000000000'
--      OR cue_id IS NULL;
-- ============================================================

BEGIN;

-- Part A: Document what cue_id represents
COMMENT ON COLUMN translation_segments.cue_id IS
    'Application-generated UUID identifying a specific parsed cue entry
     within the parent subtitle track''s timestamps_json JSONB array.

     Design note: This is NOT a database foreign key. The cue is a logical
     concept within the JSON structure of the subtitles row, not a separate
     table row. The UUID is generated at cue parse time by the translation
     orchestrator (see chinese_vietnamese/orchestrator.py).

     A cue_id must be unique within a given job_id. The composite index
     idx_translation_segments_job_cue supports job-scoped cue lookups.';

-- Part B: Guard against zero-UUID placeholder values
ALTER TABLE translation_segments
    ADD CONSTRAINT chk_translation_segments_cue_id_not_zero
    CHECK (cue_id != '00000000-0000-0000-0000-000000000000'::uuid);

INSERT INTO schema_migrations (version, description)
VALUES ('012', 'translation_segments.cue_id: COMMENT documentation + zero-UUID guard CHECK')
ON CONFLICT (version) DO NOTHING;

COMMIT;


-- Part C: Composite lookup index (outside transaction — CONCURRENTLY)
-- Supports: SELECT ... WHERE job_id = ? AND cue_id = ?
-- Used by: segment status lookups, retry logic, progress tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_translation_segments_job_cue
    ON translation_segments(job_id, cue_id);

-- Index on status for batch progress queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_translation_segments_job_status
    ON translation_segments(job_id, status);

BEGIN;
UPDATE schema_migrations
SET description = 'translation_segments.cue_id: COMMENT + zero-UUID CHECK + job/cue index'
WHERE version = '012';
COMMIT;
