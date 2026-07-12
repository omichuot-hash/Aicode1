-- ============================================================
-- Migration: 002_projects_characters_scenes.sql
-- Description: Projects, characters, scenes, and scripts.
--              Includes pgvector embedding column on scripts.
-- Depends on: 001_initial_schema.sql
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- ── 4. Projects ───────────────────────────────────────────────

CREATE TABLE projects (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name         VARCHAR(255) NOT NULL,
    description  TEXT,
    aspect_ratio VARCHAR(20)  NOT NULL DEFAULT '16:9',
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_projects_aspect_ratio
        CHECK (aspect_ratio IN ('16:9', '9:16', '1:1'))
);

CREATE INDEX idx_projects_workspace ON projects(workspace_id);

-- ── 5. Characters ─────────────────────────────────────────────

CREATE TABLE characters (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id         UUID         NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name               VARCHAR(100) NOT NULL,
    gender             VARCHAR(50),
    -- External voice service reference (no DB FK — managed by voice-engine service)
    voice_profile_id   VARCHAR(255),
    description        TEXT,
    voice_settings     JSONB,   -- stability, similarity_boost, emotion maps
    character_metadata JSONB,   -- Pose/Expression/Outfit library references
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN characters.voice_profile_id IS
    'External reference to the voice-engine service speaker clone profile.
     Not a database FK — lifecycle managed externally by the XTTS/ElevenLabs service.';

CREATE INDEX idx_characters_project ON characters(project_id);

-- ── 6. Scenes ─────────────────────────────────────────────────

CREATE TABLE scenes (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id   UUID         NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    scene_number INTEGER      NOT NULL,
    title        VARCHAR(255) NOT NULL,  -- Slugline e.g. "INT. COCKPIT - NIGHT"
    setting      VARCHAR(100),           -- INT / EXT
    location     VARCHAR(255),
    time_of_day  VARCHAR(100),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_scenes_project              ON scenes(project_id);
CREATE INDEX idx_scenes_project_scene_number ON scenes(project_id, scene_number);

-- ── 7. Scripts (1:1 with scenes) ──────────────────────────────

CREATE TABLE scripts (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id    UUID        NOT NULL UNIQUE REFERENCES scenes(id) ON DELETE CASCADE,
    raw_text    TEXT        NOT NULL,  -- Standard screenplay format / Fountain markdown
    parsed_json JSONB       NOT NULL,  -- Dialogues and action cues mapped sequentially
    version     INTEGER     NOT NULL DEFAULT 1,
    -- 1536-dimensional vector for OpenAI/Gemini semantic search
    -- Requires pgvector extension (installed in 001_initial_schema.sql)
    embedding   vector(1536),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW index for approximate nearest-neighbour vector search
-- Use cosine distance (appropriate for normalized text embeddings)
CREATE INDEX idx_scripts_embedding_hnsw
    ON scripts USING hnsw (embedding vector_cosine_ops)
    WITH (m = 16, ef_construction = 64);

COMMENT ON COLUMN scripts.embedding IS
    'OpenAI text-embedding-3-small / Gemini text-embedding-004 output.
     1536-dimensional unit vector. Used for semantic script lookup.
     HNSW index (m=16, ef=64) supports approximate cosine similarity search.';

-- ── Record migration ──────────────────────────────────────────

INSERT INTO schema_migrations (version, description)
VALUES ('002', 'Projects, characters, scenes, scripts (with pgvector HNSW index)');

COMMIT;
