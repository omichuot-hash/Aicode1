-- ============================================================
-- Migration: 011_workspace_members_indexes.sql
-- Description: Add missing secondary indexes on workspace_members
--              to support RBAC checks and user-workspace joins.
--
-- Every authenticated API request performs an RBAC membership
-- check on workspace_members. Without these indexes, each check
-- performs a full table scan regardless of table size.
--
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
--
-- ⚠️  CONCURRENTLY cannot run inside a BEGIN/COMMIT block.
--     Execute each CREATE INDEX statement as a standalone command.
--     If creation fails midway, a stale INVALID index entry may
--     remain. Clean with:
--       DROP INDEX CONCURRENTLY IF EXISTS idx_name;
--     then retry this script.
--
-- Verify validity after execution:
--   SELECT indexname, indisvalid
--   FROM pg_indexes
--   JOIN pg_class ON pg_class.relname = pg_indexes.indexname
--   JOIN pg_index ON pg_index.indexrelid = pg_class.oid
--   WHERE tablename = 'workspace_members'
--   ORDER BY indexname;
-- ============================================================

-- Index 1: Support user-first lookups
-- Used by: list_projects (JOIN on user_id alone)
-- Benefit: Replaces full table scan on every project listing
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workspace_members_user_id
    ON workspace_members(user_id);

-- Index 2: Support workspace member listings
-- Used by: list_workspace_members, membership management routes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workspace_members_workspace_id
    ON workspace_members(workspace_id);

-- Index 3: Covering index for the exact RBAC check pattern
-- Includes role column to avoid a heap fetch on membership lookups
-- Used by: All 30+ routes that call the RBAC membership guard
-- Query pattern: WHERE workspace_id = ? AND user_id = ? → SELECT role
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_workspace_members_ws_user_role
    ON workspace_members(workspace_id, user_id)
    INCLUDE (role);

-- Record migration (within a transaction, separately from CONCURRENTLY)
BEGIN;
INSERT INTO schema_migrations (version, description)
VALUES ('011', 'Secondary indexes on workspace_members: user_id, workspace_id, and covering (ws_id, user_id) INCLUDE role')
ON CONFLICT (version) DO NOTHING;
COMMIT;
