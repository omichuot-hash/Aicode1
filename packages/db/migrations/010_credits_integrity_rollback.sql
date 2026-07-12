-- ============================================================
-- Rollback: 010_credits_integrity_rollback.sql
-- Description: Remove credits integrity constraints and procedure.
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

DROP FUNCTION IF EXISTS deduct_workspace_credits(UUID, DOUBLE PRECISION, VARCHAR, VARCHAR);

ALTER TABLE workspaces
    DROP CONSTRAINT IF EXISTS chk_workspace_credits_non_negative;

DELETE FROM schema_migrations WHERE version = '010';

COMMIT;
