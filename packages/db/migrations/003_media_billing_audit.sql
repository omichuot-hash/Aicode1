-- ============================================================
-- Migration: 003_media_billing_audit.sql
-- Description: Audio tracks, video clips, subtitles, billing
--              ledger, workspace audit logs (immutable), AI
--              provider configs, and media assets catalog.
-- Depends on: 002_projects_characters_scenes.sql
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
-- ============================================================

BEGIN;

-- ── 8. Audio Tracks (dialogue / sfx / background music) ──────

CREATE TABLE audio_tracks (
    id               UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id         UUID             NOT NULL REFERENCES scenes(id)     ON DELETE CASCADE,
    character_id     UUID             REFERENCES characters(id)           ON DELETE SET NULL,
    track_type       VARCHAR(50)      NOT NULL DEFAULT 'dialogue',
    file_url         VARCHAR(1024),
    duration_seconds DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    transcript       TEXT,
    status           VARCHAR(50)      NOT NULL DEFAULT 'pending',
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_audio_track_type
        CHECK (track_type IN ('dialogue', 'sound_effect', 'background_music')),
    CONSTRAINT chk_audio_status
        CHECK (status IN ('pending', 'processing', 'completed', 'failed'))
);

CREATE INDEX idx_audio_tracks_scene     ON audio_tracks(scene_id);
CREATE INDEX idx_audio_tracks_character ON audio_tracks(character_id);
CREATE INDEX idx_audio_tracks_status    ON audio_tracks(scene_id, status);

-- ── 9. Video Clips (diffusion rendering outputs) ──────────────

CREATE TABLE video_clips (
    id               UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id         UUID             NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    sequence_order   INTEGER          NOT NULL,
    prompt           TEXT             NOT NULL,
    file_url         VARCHAR(1024),
    duration_seconds DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    status           VARCHAR(50)      NOT NULL DEFAULT 'pending',
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_video_clip_status
        CHECK (status IN ('pending', 'rendering', 'completed', 'failed'))
);

CREATE INDEX idx_video_clips_scene          ON video_clips(scene_id);
CREATE INDEX idx_video_clips_scene_sequence ON video_clips(scene_id, sequence_order);
CREATE INDEX idx_video_clips_status         ON video_clips(scene_id, status);

-- ── 10. Subtitles ─────────────────────────────────────────────

CREATE TABLE subtitles (
    id                     UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    video_clip_id          UUID        NOT NULL REFERENCES video_clips(id) ON DELETE CASCADE,
    language_code          VARCHAR(10) NOT NULL DEFAULT 'en-US',
    srt_content            TEXT,
    vtt_content            TEXT,
    timestamps_json        JSONB,  -- word-level timestamp offsets per cue
    speaker_color_mappings JSONB,  -- diarization color map per speaker
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subtitles_clip_lang ON subtitles(video_clip_id, language_code);

-- ── 11. Billing Ledger (append-only transactional trail) ─────

CREATE TABLE billing_ledger (
    id               UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id     UUID             NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    -- Positive = credit top-up; Negative = cost deduction
    amount           DOUBLE PRECISION NOT NULL,
    transaction_type VARCHAR(50)      NOT NULL,
    -- Stripe checkout ref, Celery job_id, or 'initial_registration_grant'
    reference        VARCHAR(255),
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_billing_tx_type
        CHECK (transaction_type IN (
            'tts_generation', 'video_diffusion', 'topup',
            'subscription', 'refund', 'initial_registration_grant'
        ))
);

COMMENT ON TABLE billing_ledger IS
    'Append-only credit transaction ledger. Never UPDATE or DELETE rows.
     workspace.credits is the derived running balance; this table is
     the audit trail. Use deduct_workspace_credits() function for
     atomic deductions (created in migration 010).';

CREATE INDEX idx_billing_ledger_workspace_time
    ON billing_ledger(workspace_id, created_at DESC);

-- ── 12. Workspace Audit Logs (immutable — compliance) ─────────

CREATE TABLE workspace_audit_logs (
    id           UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    -- RESTRICT: cannot delete a workspace that has audit records
    workspace_id UUID         NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
    -- SET NULL: audit records survive user account deletion
    user_id      UUID         REFERENCES users(id) ON DELETE SET NULL,
    action       VARCHAR(255) NOT NULL,
    details      TEXT,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE workspace_audit_logs IS
    'Immutable compliance audit trail. Rows must NEVER be deleted or updated.
     workspace_id uses ON DELETE RESTRICT — workspaces with audit records
     cannot be deleted without explicit log archival.
     user_id uses ON DELETE SET NULL — audit trail survives user deletion.';

CREATE INDEX idx_audit_logs_workspace_time
    ON workspace_audit_logs(workspace_id, created_at DESC);

-- ── 13. AI Providers (per-workspace API key vault) ────────────

CREATE TABLE ai_providers (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id      UUID         NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    provider_name     VARCHAR(100) NOT NULL,
    api_key_encrypted VARCHAR(512) NOT NULL,  -- AES-256 encrypted at application layer
    model_configs     JSONB,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_providers_workspace ON ai_providers(workspace_id);

-- ── 14. Media Assets (multi-tenant file catalog) ──────────────

CREATE TABLE media_assets (
    id               UUID             PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id       UUID             NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    file_url         VARCHAR(1024)    NOT NULL,
    file_type        VARCHAR(50)      NOT NULL,
    filename         VARCHAR(255)     NOT NULL,
    duration_seconds DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    -- Deterministic seed used for reproducible AI generation
    seed             INTEGER,
    created_at       TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_media_asset_file_type
        CHECK (file_type IN ('video', 'audio', 'image'))
);

CREATE INDEX idx_media_assets_project   ON media_assets(project_id);
CREATE INDEX idx_media_assets_file_type ON media_assets(project_id, file_type);

-- ── Record migration ──────────────────────────────────────────

INSERT INTO schema_migrations (version, description)
VALUES ('003', 'Audio tracks, video clips, subtitles, billing ledger, workspace audit logs, AI providers, media assets');

COMMIT;
