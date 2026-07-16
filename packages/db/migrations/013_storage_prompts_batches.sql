-- ============================================================
-- Migration: 013_storage_prompts_batches.sql
-- Description: Creates tables for:
--   - workspace_quotas      (per-workspace storage limit tracking)
--   - storage_nodes         (hierarchical virtual file system)
--   - asset_metadata        (rich metadata for storage nodes)
--   - version_snapshots     (immutable content snapshots for screenplay/subtitle)
--   - prompt_templates      (reusable AI prompt templates library)
--   - translation_batches   (batch groupings for translation queue)
--
-- Depends on: 007_storage.sql (upload_sessions), 006_render_queue.sql (translation_jobs)
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- ── 34. Workspace Quotas (per-workspace storage limits) ───────

CREATE TABLE workspace_quotas (
    workspace_id       UUID    PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
    storage_limit_bytes BIGINT NOT NULL DEFAULT 10737418240,  -- 10 GB
    storage_used_bytes  BIGINT NOT NULL DEFAULT 0,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_quota_limit_positive CHECK (storage_limit_bytes > 0),
    CONSTRAINT chk_quota_used_non_negative CHECK (storage_used_bytes >= 0),
    CONSTRAINT chk_quota_used_lte_limit CHECK (storage_used_bytes <= storage_limit_bytes)
);

COMMENT ON TABLE workspace_quotas IS
    'One row per workspace. storage_used_bytes is updated by triggers on storage_nodes.
     storage_limit_bytes is configurable per workspace tier.';

-- ── 35. Storage Nodes (hierarchical virtual file system) ──────

CREATE TABLE storage_nodes (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id     UUID          NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    parent_id        UUID          REFERENCES storage_nodes(id) ON DELETE SET NULL,
    name             VARCHAR(255)  NOT NULL,
    type             VARCHAR(50)   NOT NULL DEFAULT 'file',  -- 'folder' | 'file'
    file_path        VARCHAR(1024),
    file_size_bytes  BIGINT        NOT NULL DEFAULT 0,
    mime_type        VARCHAR(100),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_storage_node_type CHECK (type IN ('folder', 'file')),
    CONSTRAINT chk_storage_node_size_non_negative CHECK (file_size_bytes >= 0)
);

CREATE INDEX idx_storage_nodes_workspace    ON storage_nodes(workspace_id);
CREATE INDEX idx_storage_nodes_parent       ON storage_nodes(parent_id);
CREATE INDEX idx_storage_nodes_ws_parent    ON storage_nodes(workspace_id, parent_id);
CREATE INDEX idx_storage_nodes_ws_type      ON storage_nodes(workspace_id, type);

COMMENT ON COLUMN storage_nodes.parent_id IS
    'NULL = root-level item. Points to parent folder node.
     Files cascade-delete children via SET NULL.';

-- ── 36. Asset Metadata (rich metadata for storage nodes) ──────

CREATE TABLE asset_metadata (
    id               UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    storage_node_id  UUID             NOT NULL REFERENCES storage_nodes(id) ON DELETE CASCADE,
    tags             TEXT,            -- Comma-separated tags for filter queries
    duration_seconds DOUBLE PRECISION,
    resolution       VARCHAR(50),     -- e.g. '1920x1080', '4096x2160'
    updated_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_asset_metadata_node ON asset_metadata(storage_node_id);

COMMENT ON TABLE asset_metadata IS
    'One-to-one extension of storage_nodes for richer media asset metadata.
     Separated to keep storage_nodes table lean for directory listing queries.';

-- ── 37. Version Snapshots (immutable content snapshots) ───────

CREATE TABLE version_snapshots (
    id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type      VARCHAR(50) NOT NULL,   -- 'screenplay' | 'subtitle'
    entity_id        UUID        NOT NULL,
    version_number   INTEGER     NOT NULL,
    content_snapshot TEXT        NOT NULL,
    created_by       UUID        REFERENCES users(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_version_snapshot_entity_type
        CHECK (entity_type IN ('screenplay', 'subtitle')),
    CONSTRAINT chk_version_snapshot_number_positive
        CHECK (version_number >= 1)
);

CREATE INDEX idx_version_snapshots_entity   ON version_snapshots(entity_type, entity_id);
CREATE INDEX idx_version_snapshots_entity_ver ON version_snapshots(entity_type, entity_id, version_number);
CREATE UNIQUE INDEX idx_version_snapshots_unique_ver
    ON version_snapshots(entity_type, entity_id, version_number);

COMMENT ON TABLE version_snapshots IS
    'Immutable point-in-time snapshots of screenplay or subtitle content.
     entity_id is a logical application UUID (screenplay.id or subtitle.id).
     Rows are never updated or deleted.';

-- ── 38. Prompt Templates (reusable AI prompt library) ────────

CREATE TABLE prompt_templates (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name         VARCHAR(255) NOT NULL,
    category     VARCHAR(100) NOT NULL,    -- e.g. 'donghua', 'historical', 'cultivation'
    prompt_text  TEXT         NOT NULL,
    version      INTEGER      NOT NULL DEFAULT 1,
    variables    JSONB,                   -- e.g. ['tone', 'style', 'character_name']
    is_default   BOOLEAN      NOT NULL DEFAULT FALSE,
    is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_prompt_template_version_positive CHECK (version >= 1)
);

CREATE INDEX idx_prompt_templates_workspace ON prompt_templates(workspace_id);
CREATE INDEX idx_prompt_templates_ws_cat    ON prompt_templates(workspace_id, category);
CREATE INDEX idx_prompt_templates_active    ON prompt_templates(workspace_id, is_active);

-- Partial unique index: only one default per workspace+category combination
CREATE UNIQUE INDEX idx_prompt_templates_default_per_ws_cat
    ON prompt_templates(workspace_id, category)
    WHERE is_default = TRUE;

COMMENT ON TABLE prompt_templates IS
    'Workspace-scoped reusable AI prompt templates for the translation pipeline.
     Variables column stores JSONB array of placeholder names (e.g. ["tone","style"]).
     Only one template can be is_default=TRUE per workspace+category combination.';

-- ── 39. Translation Batches (queue batch groupings) ───────────

CREATE TABLE translation_batches (
    id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id              UUID        NOT NULL REFERENCES translation_jobs(id) ON DELETE CASCADE,
    status              VARCHAR(50) NOT NULL DEFAULT 'CREATED',
    priority            INTEGER     NOT NULL DEFAULT 0,
    total_segments      INTEGER     NOT NULL DEFAULT 0,
    processed_segments  INTEGER     NOT NULL DEFAULT 0,
    failed_segments     INTEGER     NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_translation_batch_status
        CHECK (status IN ('CREATED', 'RUNNING', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED')),
    CONSTRAINT chk_translation_batch_priority_non_negative CHECK (priority >= 0),
    CONSTRAINT chk_translation_batch_segments_non_negative CHECK (
        total_segments >= 0 AND processed_segments >= 0 AND failed_segments >= 0
    )
);

CREATE INDEX idx_translation_batches_job     ON translation_batches(job_id);
CREATE INDEX idx_translation_batches_status  ON translation_batches(job_id, status);
CREATE INDEX idx_translation_batches_priority ON translation_batches(priority DESC, created_at ASC);

COMMENT ON TABLE translation_batches IS
    'Logical batches grouping translation segments within a translation job.
     priority is used by the in-memory PriorityQueueWorker; higher value = higher priority.
     processed_segments + failed_segments should always <= total_segments.';

-- ── Record migration ─────────────────────────────────────────

INSERT INTO schema_migrations (version, description)
VALUES ('013', 'Storage infrastructure: workspace_quotas, storage_nodes, asset_metadata, version_snapshots, prompt_templates, translation_batches')
ON CONFLICT (version) DO NOTHING;

COMMIT;
