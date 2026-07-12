-- ============================================================
-- Migration: 001_initial_schema.sql
-- Description: Base tables — Users, Workspaces, RBAC membership,
--              schema_migrations tracking table, pgvector extension.
-- Reconstructed from schema.ts (authoritative Drizzle source).
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ⚠️  Run on fresh PostgreSQL only.
--     For existing databases, use 000_backfill_migration_history.sql
-- ============================================================

BEGIN;

-- ── Migration tracking (always first) ────────────────────────

CREATE TABLE IF NOT EXISTS schema_migrations (
    version     VARCHAR(50)  PRIMARY KEY,
    description TEXT         NOT NULL,
    applied_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Extensions ───────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS "vector";    -- pgvector 1536-dim embeddings

-- ── 1. Users ─────────────────────────────────────────────────

CREATE TABLE users (
    id            UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(50)  NOT NULL DEFAULT 'editor',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_users_role
        CHECK (role IN ('editor', 'admin', 'system_admin'))
);

CREATE INDEX idx_users_email ON users(email);

-- ── 2. Workspaces ─────────────────────────────────────────────

CREATE TABLE workspaces (
    id         UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    name       VARCHAR(255)     NOT NULL,
    credits    DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    created_at TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_workspace_credits_non_negative
        CHECK (credits >= 0)
);

-- ── 3. Workspace Members (RBAC junction) ─────────────────────

CREATE TABLE workspace_members (
    workspace_id UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id      UUID        NOT NULL REFERENCES users(id)      ON DELETE CASCADE,
    role         VARCHAR(50) NOT NULL DEFAULT 'editor',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (workspace_id, user_id),
    CONSTRAINT chk_wm_role
        CHECK (role IN ('Owner', 'Admin', 'Manager', 'Editor', 'Translator',
                        'Voice Actor', 'Reviewer', 'Guest'))
);

-- Secondary indexes for RBAC lookup patterns
CREATE INDEX idx_workspace_members_user_id      ON workspace_members(user_id);
CREATE INDEX idx_workspace_members_workspace_id ON workspace_members(workspace_id);

-- Covering index for the most frequent RBAC check (workspace + user → role)
CREATE INDEX idx_workspace_members_ws_user_role
    ON workspace_members(workspace_id, user_id)
    INCLUDE (role);

-- ── Record migration ──────────────────────────────────────────

INSERT INTO schema_migrations (version, description)
VALUES ('001', 'Initial schema: users, workspaces, workspace_members, schema_migrations tracking');

COMMIT;
