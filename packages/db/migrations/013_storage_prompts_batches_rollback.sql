-- ============================================================
-- Migration: 013_storage_prompts_batches_rollback.sql
-- Description: Rollback migration 013 — drops all tables created.
-- WARNING: This will permanently delete all data in these tables.
-- ============================================================

BEGIN;

-- Drop in reverse dependency order
DROP TABLE IF EXISTS translation_batches CASCADE;
DROP TABLE IF EXISTS prompt_templates CASCADE;
DROP TABLE IF EXISTS version_snapshots CASCADE;
DROP TABLE IF EXISTS asset_metadata CASCADE;
DROP TABLE IF EXISTS storage_nodes CASCADE;
DROP TABLE IF EXISTS workspace_quotas CASCADE;

-- Remove migration record
DELETE FROM schema_migrations WHERE version = '013';

COMMIT;
