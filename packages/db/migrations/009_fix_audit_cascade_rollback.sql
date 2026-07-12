-- ============================================================
-- Rollback: 009_fix_audit_cascade_rollback.sql
-- Description: Revert audit log and screenplay comment FK
--              changes back to CASCADE.
-- ⚠️  WARNING: Rolling back re-enables data loss on user deletion.
--              Only roll back in dev/staging environments.
--              Cannot restore NOT NULL if NULL values exist.
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- ── workspace_audit_logs: user_id revert ─────────────────────

ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS fk_audit_logs_user;

-- Only restore NOT NULL if no NULL user_ids currently exist
-- Uncomment the line below ONLY after verifying:
--   SELECT COUNT(*) FROM workspace_audit_logs WHERE user_id IS NULL;
-- must return 0.
-- ALTER TABLE workspace_audit_logs ALTER COLUMN user_id SET NOT NULL;

ALTER TABLE workspace_audit_logs
    ADD CONSTRAINT workspace_audit_logs_user_id_users_id_fk
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

-- ── workspace_audit_logs: workspace_id revert ─────────────────

ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS fk_audit_logs_workspace;

ALTER TABLE workspace_audit_logs
    ADD CONSTRAINT workspace_audit_logs_workspace_id_workspaces_id_fk
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE;

-- ── screenplay_comments: user_id revert ───────────────────────

ALTER TABLE screenplay_comments
    DROP CONSTRAINT IF EXISTS fk_screenplay_comments_user;

ALTER TABLE screenplay_comments
    ADD CONSTRAINT screenplay_comments_user_id_users_id_fk
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

DELETE FROM schema_migrations WHERE version = '009';

COMMIT;
