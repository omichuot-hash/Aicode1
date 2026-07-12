-- ============================================================
-- Migration: 009_fix_audit_cascade.sql
-- Description: Fix ON DELETE CASCADE on audit and comment tables
--              to preserve records after user/workspace deletion.
--              Ensures compliance immutability for audit logs.
--
-- Changes:
--   workspace_audit_logs.user_id:      NOT NULL + CASCADE  →  NULL + SET NULL
--   workspace_audit_logs.workspace_id: CASCADE             →  RESTRICT
--   screenplay_comments.user_id:       NOT NULL + CASCADE  →  NULL + SET NULL
--
-- Depends on: 008_add_fk_constraints.sql
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
--
-- IMPORTANT: Drizzle constraint names follow pattern:
--   {table}_{column}_{reftable}_{refcolumn}_fk
-- Verify exact names before running:
--   SELECT conname FROM pg_constraint
--   WHERE conrelid = 'workspace_audit_logs'::regclass
--      OR conrelid = 'screenplay_comments'::regclass;
-- ============================================================

BEGIN;

-- ── workspace_audit_logs: user_id ─────────────────────────────

-- Step 1: Allow NULL (audit records must survive user deletion)
ALTER TABLE workspace_audit_logs
    ALTER COLUMN user_id DROP NOT NULL;

-- Step 2: Drop Drizzle-generated CASCADE FK on user_id
--         (try both naming conventions; IF EXISTS makes it safe)
ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS workspace_audit_logs_user_id_users_id_fk;
ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS fk_audit_logs_user;

-- Step 3: Re-add with SET NULL (audit trail survives user deletion)
ALTER TABLE workspace_audit_logs
    ADD CONSTRAINT fk_audit_logs_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL;

-- ── workspace_audit_logs: workspace_id ────────────────────────

-- Step 4: Drop Drizzle-generated CASCADE FK on workspace_id
ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS workspace_audit_logs_workspace_id_workspaces_id_fk;
ALTER TABLE workspace_audit_logs
    DROP CONSTRAINT IF EXISTS fk_audit_logs_workspace;

-- Step 5: Re-add with RESTRICT (cannot delete workspace with audit history)
ALTER TABLE workspace_audit_logs
    ADD CONSTRAINT fk_audit_logs_workspace
    FOREIGN KEY (workspace_id)
    REFERENCES workspaces(id)
    ON DELETE RESTRICT;

-- ── screenplay_comments: user_id ──────────────────────────────

-- Step 6: Allow NULL (comments survive user account deletion)
ALTER TABLE screenplay_comments
    ALTER COLUMN user_id DROP NOT NULL;

-- Step 7: Drop Drizzle-generated CASCADE FK on user_id
ALTER TABLE screenplay_comments
    DROP CONSTRAINT IF EXISTS screenplay_comments_user_id_users_id_fk;
ALTER TABLE screenplay_comments
    DROP CONSTRAINT IF EXISTS fk_screenplay_comments_user;

-- Step 8: Re-add with SET NULL
ALTER TABLE screenplay_comments
    ADD CONSTRAINT fk_screenplay_comments_user
    FOREIGN KEY (user_id)
    REFERENCES users(id)
    ON DELETE SET NULL;

-- ── Documentation ─────────────────────────────────────────────

COMMENT ON TABLE workspace_audit_logs IS
    'Immutable compliance audit trail. Rows must NEVER be deleted or updated.
     workspace_id: ON DELETE RESTRICT — workspace cannot be deleted if audit records exist.
     user_id: ON DELETE SET NULL — audit trail survives user account deletion.
     Migration 009 applied 2026-07-12.';

COMMENT ON COLUMN workspace_audit_logs.user_id IS
    'Actor who performed the action. NULL after user account deletion.
     Audit record is preserved regardless of user lifecycle (SET NULL, not CASCADE).';

COMMENT ON COLUMN screenplay_comments.user_id IS
    'Author of the comment. NULL after user account deletion.
     Comment text is preserved for review history (SET NULL, not CASCADE).';

INSERT INTO schema_migrations (version, description)
VALUES ('009', 'Fix ON DELETE CASCADE → SET NULL/RESTRICT on workspace_audit_logs and screenplay_comments')
ON CONFLICT (version) DO NOTHING;

COMMIT;
