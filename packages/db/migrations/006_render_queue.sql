-- Migration: 006_render_queue.sql
-- Description: Define schemas for TranslationJob, TranslationSegment, TranslationProvider, RenderJob, Worker, Activity, and Notification

CREATE TABLE translation_providers (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    model_name VARCHAR(255) NOT NULL,
    api_key_ref VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE translation_jobs (
    id UUID PRIMARY KEY,
    track_id UUID NOT NULL,
    provider_id UUID,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    progress DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE translation_segments (
    id UUID PRIMARY KEY,
    job_id UUID NOT NULL,
    cue_id UUID NOT NULL,
    source_text TEXT NOT NULL,
    translated_text TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    confidence DOUBLE PRECISION,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE render_jobs (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    progress DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    file_url VARCHAR(1024),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE workers (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'offline',
    last_ping TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE activities (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    user_id UUID,
    action_type VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE notifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_trans_jobs_track ON translation_jobs(track_id);
CREATE INDEX idx_trans_segments_job ON translation_segments(job_id);
CREATE INDEX idx_render_jobs_project ON render_jobs(project_id);
CREATE INDEX idx_activities_workspace ON activities(workspace_id);
CREATE INDEX idx_notifications_user ON notifications(user_id);
