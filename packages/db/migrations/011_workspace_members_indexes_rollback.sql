-- ============================================================
-- Rollback: 011_workspace_members_indexes_rollback.sql
-- Description: Drop secondary indexes added by migration 011.
-- CONCURRENTLY: no table lock, safe during business hours.
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

DROP INDEX CONCURRENTLY IF EXISTS idx_workspace_members_user_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_workspace_members_workspace_id;
DROP INDEX CONCURRENTLY IF EXISTS idx_workspace_members_ws_user_role;

BEGIN;
DELETE FROM schema_migrations WHERE version = '011';
COMMIT;
