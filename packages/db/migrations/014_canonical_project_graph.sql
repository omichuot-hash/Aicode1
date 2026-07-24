-- ============================================================
-- Migration: 014_canonical_project_graph.sql
-- Description: Creates canonical project graph entities:
--   - sequences          (sequence hierarchy within project)
--   - scenes             (scene breakdowns with timebase)
--   - shots              (shot list with camera/action metadata)
--   - subtitle_tracks    (multilingual track management & active revisions)
--   - subtitle_cues      (canonical timed cue storage with integer timebase & UUIDs)
--   - subtitle_revisions (immutable track version history)
--
-- Author: VietSub Timeline Studio 2026 Core
-- ============================================================

BEGIN;

-- ── 36. Sequences ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sequences (
    id               UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id       UUID          NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sequence_order   INT           NOT NULL DEFAULT 1,
    name             VARCHAR(255)  NOT NULL DEFAULT 'Sequence 1',
    timebase_fps     NUMERIC(6,3)  NOT NULL DEFAULT 24.000,
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sequences_fps_positive CHECK (timebase_fps > 0)
);

CREATE INDEX IF NOT EXISTS idx_sequences_project ON sequences(project_id, sequence_order);

-- ── 37. Scenes ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scenes (
    id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id        UUID          NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sequence_id       UUID          REFERENCES sequences(id) ON DELETE SET NULL,
    scene_number      INT           NOT NULL DEFAULT 1,
    title             VARCHAR(255)  NOT NULL DEFAULT '',
    synopsis          TEXT          NOT NULL DEFAULT '',
    character_names   JSONB         NOT NULL DEFAULT '[]'::jsonb,
    start_time_ms     BIGINT        NOT NULL DEFAULT 0,
    end_time_ms       BIGINT        NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_scenes_time_order CHECK (end_time_ms >= start_time_ms)
);

CREATE INDEX IF NOT EXISTS idx_scenes_project ON scenes(project_id, scene_number);

-- ── 38. Shots ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shots (
    id                UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id          UUID          NOT NULL REFERENCES scenes(id) ON DELETE CASCADE,
    sequence_id       UUID          REFERENCES sequences(id) ON DELETE CASCADE,
    shot_number       INT           NOT NULL DEFAULT 1,
    shot_type         VARCHAR(50)   NOT NULL DEFAULT 'Medium',
    description       TEXT          NOT NULL DEFAULT '',
    duration_ms       BIGINT        NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_shots_scene ON shots(scene_id, shot_number);

-- ── 39. Subtitle Tracks ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subtitle_tracks (
    id                   UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id           UUID          NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    sequence_id          UUID          REFERENCES sequences(id) ON DELETE CASCADE,
    language_code        VARCHAR(10)   NOT NULL DEFAULT 'vi',
    track_name           VARCHAR(255)  NOT NULL DEFAULT 'Main Vietnamese Subtitles',
    is_master            BOOLEAN       NOT NULL DEFAULT FALSE,
    is_ai_generated      BOOLEAN       NOT NULL DEFAULT FALSE,
    current_revision_num INT           NOT NULL DEFAULT 1,
    created_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subtitle_tracks_project ON subtitle_tracks(project_id, language_code);

-- ── 40. Subtitle Cues ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS subtitle_cues (
    id                 UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id           UUID          NOT NULL REFERENCES subtitle_tracks(id) ON DELETE CASCADE,
    sequence_num       INT           NOT NULL DEFAULT 1,
    start_time_ms      BIGINT        NOT NULL DEFAULT 0,
    end_time_ms        BIGINT        NOT NULL DEFAULT 0,
    source_text        TEXT          NOT NULL DEFAULT '',
    target_text        TEXT          NOT NULL DEFAULT '',
    speaker            VARCHAR(255)  NOT NULL DEFAULT '',
    cue_type           VARCHAR(50)   NOT NULL DEFAULT 'dialogue',
    status             VARCHAR(50)   NOT NULL DEFAULT 'draft',
    ai_provenance      JSONB         NOT NULL DEFAULT '{}'::jsonb,
    waiver_reason      TEXT,
    created_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_cue_time_order CHECK (end_time_ms >= start_time_ms),
    CONSTRAINT chk_cue_status CHECK (status IN ('draft', 'ai_proposed', 'human_reviewed', 'approved', 'qc_failed', 'qc_passed', 'locked', 'released'))
);

CREATE INDEX IF NOT EXISTS idx_subtitle_cues_track ON subtitle_cues(track_id, sequence_num);
CREATE INDEX IF NOT EXISTS idx_subtitle_cues_timing ON subtitle_cues(track_id, start_time_ms, end_time_ms);

-- ── 41. Subtitle Revisions ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS subtitle_revisions (
    id                  UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    track_id            UUID          NOT NULL REFERENCES subtitle_tracks(id) ON DELETE CASCADE,
    revision_num        INT           NOT NULL,
    commit_message      TEXT          NOT NULL DEFAULT 'Auto-save snapshot',
    cues_snapshot       JSONB         NOT NULL DEFAULT '[]'::jsonb,
    created_by_user_id  UUID,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_track_revision UNIQUE (track_id, revision_num)
);

CREATE INDEX IF NOT EXISTS idx_subtitle_revisions_track ON subtitle_revisions(track_id, revision_num);

COMMIT;
