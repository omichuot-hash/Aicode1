-- ============================================================
-- Migration: 000_backfill_migration_history.sql
-- Description: For EXISTING databases bootstrapped via
--              SQLAlchemy Base.metadata.create_all().
--              Creates schema_migrations tracking table and
--              back-fills version history without re-creating
--              any tables.
-- ⚠️  Run THIS instead of 001–004 on existing databases.
-- ⚠️  Run BEFORE any corrective migrations (008–012).
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- Create tracking table if it doesn't already exist
CREATE TABLE IF NOT EXISTS schema_migrations (
    version     VARCHAR(50)  PRIMARY KEY,
    description TEXT         NOT NULL,
    applied_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Back-fill all historical migrations as already applied
INSERT INTO schema_migrations (version, description, applied_at)
VALUES
    ('001', 'Backfilled: users, workspaces, workspace_members', NOW()),
    ('002', 'Backfilled: projects, characters, scenes, scripts', NOW()),
    ('003', 'Backfilled: audio_tracks, video_clips, subtitles, billing_ledger, workspace_audit_logs, ai_providers, media_assets', NOW()),
    ('004', 'Backfilled: screenplays, screenplay_versions, screenplay_comments, workflows, agent_conversations, storyboard_frames, scene_compositions', NOW()),
    ('005', 'Backfilled: project_versions, glossaries, glossary_entries, name_dictionary_entries, translation_memory_entries', NOW()),
    ('006', 'Backfilled: translation_providers, translation_jobs, translation_segments, render_jobs, workers, activities, notifications', NOW()),
    ('007', 'Backfilled: upload_sessions', NOW())
ON CONFLICT (version) DO NOTHING;  -- idempotent: safe to re-run

COMMIT;
