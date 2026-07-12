-- ============================================================
-- Migration: 004_creative_pipeline.sql
-- Description: Screenplays (full-document), screenplay versions,
--              screenplay comments, workflows (DAG engine),
--              agent conversations, storyboard frames, and
--              scene compositions.
-- Depends on: 003_media_billing_audit.sql
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- ── 15. Screenplays (full-document Fountain store) ────────────

CREATE TABLE screenplays (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id       UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    fountain_content TEXT        NOT NULL DEFAULT '',
    -- Mutable version counter; canonical version is max(screenplay_versions.version)
    version          INTEGER     NOT NULL DEFAULT 1,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN screenplays.version IS
    'Convenience counter for the current draft version. Keep in sync with
     max(screenplay_versions.version) for this screenplay_id. The actual
     canonical content is stored in screenplay_versions rows.';

CREATE INDEX idx_screenplays_project ON screenplays(project_id);

-- ── 16. Screenplay Versions (immutable revision snapshots) ────

CREATE TABLE screenplay_versions (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    screenplay_id    UUID         NOT NULL REFERENCES screenplays(id) ON DELETE CASCADE,
    fountain_content TEXT         NOT NULL,
    version          INTEGER      NOT NULL,
    description      VARCHAR(255),  -- e.g. "Act 2 revision post-director notes"
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
    -- No updated_at: version rows are immutable snapshots
);

CREATE INDEX idx_screenplay_versions_sp_ver ON screenplay_versions(screenplay_id, version);
CREATE UNIQUE INDEX idx_screenplay_versions_unique_ver
    ON screenplay_versions(screenplay_id, version);

-- ── 17. Screenplay Comments (line-level review feedback) ──────

CREATE TABLE screenplay_comments (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    screenplay_id UUID        NOT NULL REFERENCES screenplays(id) ON DELETE CASCADE,
    -- SET NULL: comments survive user account deletion (preserved for review history)
    user_id       UUID        REFERENCES users(id) ON DELETE SET NULL,
    line_number   INTEGER     NOT NULL,
    comment_text  TEXT        NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    -- No updated_at: comments are immutable once submitted
);

CREATE INDEX idx_screenplay_comments_sp ON screenplay_comments(screenplay_id);

-- ── 18. Workflows (DAG pipeline engine) ───────────────────────

CREATE TABLE workflows (
    id         UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID             NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name       VARCHAR(255)     NOT NULL,
    dag_steps  JSONB            NOT NULL,  -- ordered array of step definitions
    status     VARCHAR(50)      NOT NULL DEFAULT 'pending',
    progress   DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    created_at TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_workflow_status
        CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
    CONSTRAINT chk_workflow_progress
        CHECK (progress >= 0.0 AND progress <= 100.0)
);

CREATE INDEX idx_workflows_project_status ON workflows(project_id, status);

-- ── 19. Agent Conversations (multi-agent dialog history) ──────

CREATE TABLE agent_conversations (
    id         UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID         NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    agent_role VARCHAR(100) NOT NULL,
    prompt     TEXT         NOT NULL,
    response   TEXT         NOT NULL,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    -- No updated_at: conversation turns are append-only
);

CREATE INDEX idx_agent_conversations_project ON agent_conversations(project_id);

-- ── 20. Storyboard Frames ─────────────────────────────────────

CREATE TABLE storyboard_frames (
    id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    -- project_id is intentional denormalization: scenes can be NULL for pre-scene frames
    project_id   UUID        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scene_id     UUID        REFERENCES scenes(id) ON DELETE CASCADE,
    shot_number  INTEGER     NOT NULL DEFAULT 1,
    prompt       TEXT        NOT NULL,
    camera_angle VARCHAR(100),
    lens         VARCHAR(100),
    movement     VARCHAR(100),
    lighting     VARCHAR(100),
    mood         VARCHAR(100),
    file_url     VARCHAR(1024),
    seed         INTEGER,
    status       VARCHAR(50) NOT NULL DEFAULT 'pending',
    version      INTEGER     NOT NULL DEFAULT 1,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_storyboard_status
        CHECK (status IN ('pending', 'generating', 'completed', 'failed'))
);

COMMENT ON COLUMN storyboard_frames.project_id IS
    'Intentional denormalization: scene_id can be NULL for pre-scene storyboards.
     project_id anchors the frame to a project even when scene_id is absent.';

CREATE INDEX idx_storyboard_project    ON storyboard_frames(project_id);
CREATE INDEX idx_storyboard_scene_shot ON storyboard_frames(scene_id, shot_number);

-- ── 21. Scene Compositions ────────────────────────────────────

CREATE TABLE scene_compositions (
    id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id           UUID        NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    camera_preset      VARCHAR(255),
    lighting_preset    VARCHAR(255),
    mood_preset        VARCHAR(255),
    environment_preset VARCHAR(255),
    music_url          VARCHAR(1024),
    effects_url        VARCHAR(1024),
    validation_rules   JSONB,   -- per-scene quality gate rule definitions
    timeline_items     JSONB,   -- multitrack sequencer item positions
    version            INTEGER  NOT NULL DEFAULT 1,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_scene_compositions_scene ON scene_compositions(scene_id);

-- ── Record migration ──────────────────────────────────────────

INSERT INTO schema_migrations (version, description)
VALUES ('004', 'Screenplays, screenplay versions/comments, workflows, agent conversations, storyboard frames, scene compositions');

COMMIT;
